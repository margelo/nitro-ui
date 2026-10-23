//
//  HybridImageLoader.swift
//  NitroImage
//
//  Created by Marc Rousavy on 25.07.25.
//

import Foundation
import UIKit
internal import NitroModules
internal import NitroModulesCxx

final class HybridImageLoader: HybridImageLoaderSpec {
  typealias LoadFunc = any Callback<(), any Promise<any HybridImageSpec>>

  private let load: LoadFunc
  private let allowCaching: Bool
  private var cachedResult: (any HybridImageSpec)? = nil
  private var requestToken = ImageRequestToken()

  init(loadFunc: LoadFunc, allowCaching: Bool = true) throws {
    self.load = loadFunc
    self.allowCaching = allowCaching
    try super.init()
  }

  func dispose() {
    requestToken = ImageRequestToken()
    self.cachedResult = nil
  }

  func loadImage() throws -> any Promise<any HybridImageSpec> {
    if allowCaching, let cachedResult {
      return .resolved(with: cachedResult)
    }
    let token = requestToken
    let promise = try load.callSync()
    guard allowCaching else { return promise }
    return .async { @MainActor [weak self] in
      let image = try await promise.await()
      guard let self, self.requestToken === token else { return image }
      self.cachedResult = image
      return image
    }
  }

  func requestImage(forView view: any HybridImageViewSpec) throws {
    guard let view = view as? NativeImageView else {
      throw RuntimeError("The image view does not conform to NativeImageView!")
    }
    let imageView = view.view
    let request = ImageRequestToken()
    requestToken = request
    let promise = try loadImage()

    Task { @MainActor [weak self, weak imageView] in
      do {
        let image = try await promise.await()
        guard let self, self.requestToken === request else { return }
        guard let imageView else { return }
        imageView.image = image.uiImage
      } catch {
        guard let self, self.requestToken === request else { return }
        guard imageView != nil else { return }
        let cppError = error.toCpp()
        margelo.nitro.GlobalErrorHandler.reportError(.UICallback, cppError)
      }
    }
  }

  func dropImage(forView view: any HybridImageViewSpec) throws {
    guard let view = view as? NativeImageView else {
      throw RuntimeError("The image view does not conform to NativeImageView!")
    }
    let imageView = view.view
    requestToken = ImageRequestToken()
    imageView.image = nil
  }
}

private final class ImageRequestToken {}
