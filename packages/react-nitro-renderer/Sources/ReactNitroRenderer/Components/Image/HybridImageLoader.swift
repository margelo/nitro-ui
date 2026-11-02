//
//  HybridImageLoader.swift
//  NitroImage
//
//  Created by Marc Rousavy on 25.07.25.
//

import UIKit
internal import NitroModules

final class HybridImageLoader: HybridImageLoaderSpec {
  typealias LoadFunc = any Callback<(), any Promise<any HybridImageSpec>>

  private let load: LoadFunc
  private let allowCaching: Bool
  // The host enters on the main thread; async state updates stay on MainActor.
  private var state = ImageLoaderState.idle
  private var viewRequests: [ObjectIdentifier: ImageRequestToken] = [:]

  init(loadFunc: LoadFunc, allowCaching: Bool = true) throws {
    self.load = loadFunc
    self.allowCaching = allowCaching
    try super.init()
  }

  func dispose() {
    state = .idle
    viewRequests.removeAll()
  }

  func loadImage() throws -> any Promise<any HybridImageSpec> {
    switch state {
    case .loaded(let image):
      return .resolved(with: image)
    case .loading(let promise, _):
      return promise
    case .idle:
      break
    }

    let source = try load.callSync()
    let token = ImageRequestToken()
    let promise: any Promise<any HybridImageSpec> = .async { @MainActor [weak self] in
      do {
        let image = try await source.await()
        if let self,
           case .loading(_, let currentToken) = self.state,
           currentToken === token {
          self.state = self.allowCaching ? .loaded(image) : .idle
        }
        return image
      } catch {
        if let self,
           case .loading(_, let currentToken) = self.state,
           currentToken === token {
          self.state = .idle
        }
        throw error
      }
    }
    state = .loading(promise: promise, token: token)
    return promise
  }

  func requestImage(forView view: any HybridImageViewSpec) throws {
    let imageView = view.view
    let viewId = ObjectIdentifier(imageView)
    viewRequests.removeValue(forKey: viewId)
    let promise = try loadImage()
    let request = ImageRequestToken()
    viewRequests[viewId] = request

    Task { @MainActor [weak self, weak imageView] in
      do {
        let image = try await promise.await()
        guard let self, self.viewRequests[viewId] === request else { return }
        self.viewRequests.removeValue(forKey: viewId)
        imageView?.image = image.uiImage
      } catch {
        guard let self, self.viewRequests[viewId] === request else { return }
        self.viewRequests.removeValue(forKey: viewId)
        guard imageView != nil else { return }
        UIErrorHandler.report(error)
      }
    }
  }

  func dropImage(forView view: any HybridImageViewSpec) throws {
    let imageView = view.view
    let viewId = ObjectIdentifier(imageView)
    viewRequests.removeValue(forKey: viewId)
    imageView.image = nil
  }
}
