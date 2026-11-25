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
  let decodeOnLoad: Bool
  private var cachedTraits: UITraitCollection?
  private var cachedResult: (any HybridImageSpec)? = nil
  private var requestToken = ImageRequestToken()

  init(load: LoadFunc, options: ImageLoaderOptions?) throws {
    self.load = load
    self.allowCaching = options?.allowCaching ?? true
    self.decodeOnLoad = options?.decodeOnLoad ?? true
    try super.init()
  }

  private func loadSource() throws -> any Promise<any HybridImageSpec> {
    let source = try load.callSync()
    let result: any Promise<any HybridImageSpec> = .pending()
    source.addOnResolvedListener { source in
      do {
        let decoded: any Promise<any HybridImageSpec>
        switch source {
        case .first(let image):
          result.resolve(result: image)
          return
        case .second(let bytes):
          decoded = try HybridImageFactory.loadFromEncodedImageDataAsync(data: bytes)
        case .third(let resource):
          decoded = try HybridImageFactory.loadFromResourcesAsync(name: resource.resourceName)
        }
        decoded.addOnResolvedListener { result.resolve(result: $0) }
        decoded.addOnRejectedListener { result.reject(error: $0) }
      } catch {
        result.reject(error: error)
      }
    }
    source.addOnRejectedListener { result.reject(error: $0) }
    return result
  }

  func dispose() {
    requestToken = ImageRequestToken()
    self.cachedResult = nil
  }

  func loadImage() throws -> any Promise<any HybridImageSpec> {
    return try loadImage(for: .current)
  }

  private func loadImage(for traits: UITraitCollection) throws -> any Promise<any HybridImageSpec> {
    if let cachedResult, !decodeOnLoad || cachedTraits == traits {
      return .resolved(with: cachedResult)
    }
    cachedResult = nil
    let token = requestToken
    let promise = try loadSource()
    let decodeOnLoad = self.decodeOnLoad
    if !decodeOnLoad && !allowCaching { return promise }
    return .async { @MainActor [weak self] in
      let source = try await promise.await()
      let result: any HybridImageSpec
      if decodeOnLoad {
        result = try await Self.decode(source, for: traits)
      } else {
        result = source
      }
      if let self, self.allowCaching, self.requestToken === token {
        self.cachedResult = result
        self.cachedTraits = traits
      }
      return result
    }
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
    requestToken = request
    let promise = try loadImage(for: imageView.traitCollection)

    Task { @MainActor [weak self, weak imageView] in
      do {
        let image = try await promise.await()
        guard let self, self.requestToken === request else { return }
        guard let imageView else { return }
        imageView.image = image.uiImage
      } catch {
        guard let self, self.requestToken === request else { return }
        guard imageView != nil else { return }
        UIErrorHandler.report(error)
      }
    }
  }

  func dropImage(forView view: any HybridImageViewSpec) throws {
    let imageView = view.view
    requestToken = ImageRequestToken()
    imageView.image = nil
  }
}

private final class ImageRequestToken {}
