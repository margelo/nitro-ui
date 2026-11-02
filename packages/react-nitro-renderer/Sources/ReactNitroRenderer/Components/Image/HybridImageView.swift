//
//  HybridImageView.swift
//  ReactNitroRenderer
//
//  Created by Hanno Gödecke on 18.10.2026.
//

internal import NitroModules
internal import UIKit

final class HybridImageView: HybridImageViewSpec, ViewLifecycleDelegate {
  typealias AllowedChildrenType = Never

  let yogaNode = YGNode()
  var parentReference: (any HybridViewSpec)?
  let view: UIImageView

  private var imageLoader: (any HybridImageLoaderSpec)?
  private var imageTask: Task<Void, Never>?
  private var needsImageUpdate = false
  private var resetImageBeforeLoad = false

  override init() throws {
    let imageView = CustomImageView()
    view = imageView
    try super.init()
    imageView.delegate = self
  }

  deinit {
    imageTask?.cancel()
  }

  var image: Variant__any_HybridImageSpec___any_HybridImageLoaderSpec_? {
    didSet {
      if case .first(let previousImage) = oldValue,
         case .first(let currentImage) = image,
         previousImage === currentImage {
        return
      }
      if case .second(let previousLoader) = oldValue,
         case .second(let currentLoader) = image,
         previousLoader === currentLoader {
        return
      }
      if oldValue == nil && image == nil {
        return
      }
      needsImageUpdate = true
    }
  }

  var resizeMode: ResizeMode? {
    didSet {
      let mode = resizeMode ?? .cover
      view.contentMode = mode.toUIContentMode()
    }
  }

  var recyclingKey: String? {
    didSet {
      guard recyclingKey != oldValue else { return }
      resetImageBeforeLoad = true
      needsImageUpdate = true
    }
  }

  func afterUpdate() throws {
    defaultAfterUpdate()
    guard needsImageUpdate else { return }
    needsImageUpdate = false
    try updateImage()
  }

  private func updateImage() throws {
    willHide()
    imageLoader = nil
    if resetImageBeforeLoad {
      view.image = nil
      resetImageBeforeLoad = false
    }

    switch image {
    case .first(let image):
      view.image = image.uiImage
    case .second(let loader):
      imageLoader = loader
      if view.window != nil {
        try willShow()
      }
    case nil:
      view.image = nil
    }
  }

  func willShow() throws {
    imageTask?.cancel()
    guard let imageLoader else { return }
    let promise = try imageLoader.loadImage()
    let imageView = view
    imageTask = Task { @MainActor [weak imageView] in
      do {
        let image = try await promise.await()
        guard Task.isCancelled == false else { return }
        imageView?.image = image.uiImage
      } catch {
        guard Task.isCancelled == false, imageView != nil else { return }
        UIErrorHandler.report(error)
      }
    }
  }

  func willHide() {
    imageTask?.cancel()
    imageTask = nil
    if imageLoader != nil {
      view.image = nil
    }
  }

  func dispose() {
    willHide()
    imageLoader = nil
    image = nil
    needsImageUpdate = false
    resetImageBeforeLoad = false
    view.image = nil
  }
}
