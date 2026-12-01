//
//  HybridImageLoader.swift
//  NitroImage
//
//  Created by Marc Rousavy on 25.07.25.
//

import Foundation
import UIKit
internal import NitroModules

final class HybridImageLoader: HybridImageLoaderSpec {
  typealias LoadFunc = any Callback<(), any Promise<ImageSource>>

  private let load: LoadFunc
  private let allowCaching: Bool
  private let cacheKey: String?
  let decodeOnLoad: Bool
  private var sourceTask: Task<ImageLoaderSource, Error>?
  private var pendingSources: [UUID: Task<ImageLoaderSource, Error>] = [:]
  private var exports = 0
  private var cached: (target: ImageDecodeTarget?, traits: UITraitCollection, result: any Promise<any HybridImageSpec>)?
  private var cacheToken = ImageRequestToken()
  private let requests = NSMapTable<UIImageView, ImageRequestToken>.weakToStrongObjects()

  init(load: LoadFunc, options: ImageLoaderOptions?) throws {
    self.load = load
    self.allowCaching = options?.allowCaching ?? true
    self.cacheKey = self.allowCaching ? options?.cacheKey : nil
    self.decodeOnLoad = options?.decodeOnLoad ?? true
    try super.init()
  }

  @MainActor
  private func source(skippingDisk: Bool = false) -> Task<ImageLoaderSource, Error> {
    if let sourceTask { return sourceTask }
    let callback = load
    let cacheKey = self.cacheKey
    let generation = ImageDiskCache.shared.generation
    let id = UUID()
    let task = Task { @MainActor [weak self] () throws -> ImageLoaderSource in
      defer { self?.pendingSources[id] = nil }
      let source: ImageLoaderSource
      if let cacheKey, !skippingDisk, let file = await ImageDiskCache.shared.lookup(cacheKey) {
        source = .file(file, cached: true)
      } else {
        try Task.checkCancellation()
        let supplied = try await Self.call(callback)
        try Task.checkCancellation()
        source = try await Self.resolve(supplied, cacheKey: cacheKey, generation: generation)
      }
      return source
    }
    pendingSources[id] = task
    if allowCaching { sourceTask = task }
    return task
  }

  @MainActor
  private static func call(_ callback: LoadFunc) async throws -> ImageLoaderSource {
    try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<ImageLoaderSource, Error>) in
      do {
        let input = try callback.callSync()
        input.addOnResolvedListener { source in
          let value: ImageLoaderSource
          switch source {
          case .first(let image):
            value = .image(image)
          case .second(let bytes):
            let data = bytes.toData(copyIfNeeded: true)
            value = .encoded(data)
          case .third(let resource):
            value = .resource(resource.resourceName)
          case .fourth(let remote):
            value = .remote(remote)
          }
          continuation.resume(returning: value)
        }
        input.addOnRejectedListener { error in continuation.resume(throwing: error) }
      } catch {
        continuation.resume(throwing: error)
      }
    }
  }

  /// Downloads a remote image, and keeps supplied bytes on disk for the next launch.
  @MainActor
  private static func resolve(_ source: ImageLoaderSource, cacheKey: String?, generation: Int) async throws -> ImageLoaderSource {
    switch source {
    case .remote(let image):
      switch try await ImageDownloads.shared.fetch(image, cacheKey: cacheKey, generation: generation) {
      case .cached(let file): return .file(file, cached: true)
      case .data(let data): return .encoded(data)
      }
    case .encoded(let data):
      if let cacheKey { ImageDiskCache.shared.store(data, for: cacheKey, generation: generation) }
      return source
    case .image, .resource, .file:
      return source
    }
  }

  private func cancelPendingSources() {
    guard !pendingSources.isEmpty else { return }
    for task in pendingSources.values { task.cancel() }
    pendingSources.removeAll()
    sourceTask = nil
    cached = nil
    cacheToken = ImageRequestToken()
  }

  private func cancelIfUnused() {
    if requests.count == 0 && exports == 0 { cancelPendingSources() }
  }

  func dispose() {
    cancelPendingSources()
    cacheToken = ImageRequestToken()
    requests.removeAllObjects()
    sourceTask = nil
    cached = nil
  }

  private func memoryKey(for target: ImageDecodeTarget?, traits: UITraitCollection) -> ImageMemoryKey? {
    guard let cacheKey else { return nil }
    let display = ImageDecodeTraits(traits)
    return ImageMemoryKey(cacheKey: cacheKey, target: target, traits: display, prepared: decodeOnLoad)
  }

  func loadImage() throws -> any Promise<any HybridImageSpec> {
    return .async { @MainActor in
      self.exports += 1
      defer {
        self.exports -= 1
        self.cancelIfUnused()
      }
      let result = self.image(for: nil, traits: .current)
      return try await result.await()
    }
  }

  @MainActor
  private func image(for target: ImageDecodeTarget?, traits: UITraitCollection) -> any Promise<any HybridImageSpec> {
    let key = memoryKey(for: target, traits: traits)
    if let key, let image = ImageMemoryCache.shared.image(for: key) {
      return .resolved(with: image)
    }
    if let cached, cached.target == target, cached.traits == traits { return cached.result }
    let input = source()
    let token = ImageRequestToken()
    cacheToken = token
    let prepare = decodeOnLoad
    let memoryGeneration = ImageMemoryCache.shared.generation
    let result: any Promise<any HybridImageSpec> = .async { @MainActor [weak self] in
      do {
        let source = try await input.value
        if case .image = source, self?.cacheToken === token { self?.sourceTask = nil }
        let image: any HybridImageSpec
        do {
          image = try await Self.decode(source, target: target, traits: traits, prepare: prepare)
        } catch {
          guard case .file(_, cached: true) = source, let self, let key = self.cacheKey,
                self.sourceTask == input else { throw error }
          ImageDiskCache.shared.remove(key)
          self.sourceTask = nil
          let retry = self.source(skippingDisk: true)
          let fresh = try await retry.value
          image = try await Self.decode(fresh, target: target, traits: traits, prepare: prepare)
        }
        if let key {
          if memoryGeneration == ImageMemoryCache.shared.generation { ImageMemoryCache.shared.insert(image, for: key) }
          if self?.cacheToken === token {
            self?.cached = nil
            self?.sourceTask = nil
          }
        }
        return image
      } catch {
        if self?.cacheToken === token {
          self?.sourceTask = nil
          self?.cached = nil
        }
        throw error
      }
    }
    if allowCaching { cached = (target, traits, result) }
    return result
  }

  @MainActor
  private static func decode(_ source: ImageLoaderSource, target: ImageDecodeTarget?, traits: UITraitCollection, prepare: Bool) async throws -> any HybridImageSpec {
    switch source {
    case .image(let image):
      if prepare { return try await decode(image, for: traits) }
      return image
    case .encoded(let data):
      let decoded = try await ImageDecodeTarget.decode(data, target: target, prepare: prepare)
      let image = try HybridImage(uiImage: decoded.image)
      if prepare && !decoded.isThumbnail { return try await decode(image, for: traits) }
      return image
    case .remote:
      throw RuntimeError("The remote image has not finished downloading.")
    case .file(let url, _):
      let decoded = try await ImageDecodeTarget.decodeFile(url, target: target, prepare: prepare)
      let image = try HybridImage(uiImage: decoded.image)
      if prepare && !decoded.isThumbnail { return try await decode(image, for: traits) }
      return image
    case .resource(let name):
      let variant = try await resource(named: name, traits: traits)
      if let target, let size = target.thumbnailSize(for: variant) {
        guard let thumbnail = await variant.byPreparingThumbnail(ofSize: size) else {
          throw RuntimeError("Could not decode the image resource at the requested size.")
        }
        let image = thumbnail.withRenderingMode(variant.renderingMode)
        return try HybridImage(uiImage: image)
      }
      let image = try HybridImage(uiImage: variant)
      if prepare { return try await decode(image, for: traits) }
      return image
    }
  }

  @concurrent
  private static func resource(named name: String, traits: UITraitCollection) async throws -> UIImage {
    guard let image = BundledImage.load(named: name, traits: traits) else {
      throw RuntimeError("Failed to load image resource \(name).")
    }
    return image
  }

  @MainActor
  private static func decode(_ source: any HybridImageSpec, for traits: UITraitCollection) async throws -> any HybridImageSpec {
    let image = source.uiImage
    // Let UIKit draw symbols, animations and Core Image images directly.
    guard !image.isSymbolImage, image.images == nil, image.ciImage == nil, let asset = image.imageAsset else {
      return source
    }
    let variant = asset.image(with: traits)
    let prepared: UIImage? = await withCheckedContinuation { continuation in
      traits.performAsCurrent {
        variant.prepareForDisplay { result in continuation.resume(returning: result) }
      }
    }
    guard let prepared else {
      throw RuntimeError("Could not decode the bitmap for display.")
    }
    return try HybridImage(uiImage: prepared)
  }

  func requestImage(forView view: any HybridImageViewSpec) throws {
    let imageView = view.view
    let request = ImageRequestToken()
    requests.setObject(request, forKey: imageView)

    var target: ImageDecodeTarget?
    if view.decodeSize != .original && view.resizeMode != .center {
      guard imageView.bounds.width > 0, imageView.bounds.height > 0 else { return }
      let scale = imageView.traitCollection.displayScale
      let width = ceil(imageView.bounds.width * scale)
      let height = ceil(imageView.bounds.height * scale)
      target = ImageDecodeTarget(width: width, height: height, contain: view.resizeMode == .contain)
    }
    let traits = imageView.traitCollection
    if let key = memoryKey(for: target, traits: traits), let image = ImageMemoryCache.shared.image(for: key) {
      imageView.image = image.uiImage
      return
    }
    Task { @MainActor [weak self, weak imageView] in
      let isCurrent = { imageView.map { self?.requests.object(forKey: $0) === request } == true }
      do {
        guard isCurrent(), let promise = self?.image(for: target, traits: traits) else { return }
        let image = try await promise.await()
        guard isCurrent() else { return }
        imageView?.image = image.uiImage
      } catch {
        guard isCurrent() else { return }
        UIErrorHandler.report(error)
      }
    }
  }

  func dropImage(forView view: any HybridImageViewSpec) throws {
    let imageView = view.view
    requests.removeObject(forKey: imageView)
    imageView.image = nil
    cancelIfUnused()
  }
}

private enum ImageLoaderSource {
  case image(any HybridImageSpec)
  case encoded(Data)
  case file(URL, cached: Bool)
  case remote(RemoteImage)
  case resource(String)
}

private final class ImageRequestToken {}
