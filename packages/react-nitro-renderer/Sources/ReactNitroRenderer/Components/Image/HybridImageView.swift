//
//  HybridImageView.swift
//  ReactNitroRenderer
//
//  Created by Hanno Gödecke on 18.10.2026.
//

internal import NitroModules
internal import NitroModulesCxx
internal import UIKit

final class HybridImageView: HybridImageViewSpec, NativeImageView, ViewLifecycleDelegate {
  typealias AllowedChildrenType = Never

  let yogaNode = YGNode()
  var parentReference: (any HybridViewSpec)?
  let view: UIImageView

  private var imageLoader: (any HybridImageLoaderSpec)?
  private var needsImageUpdate = false
  private var resetImageBeforeLoad = false

  override init() throws {
    let imageView = CustomImageView()
    view = imageView
    try super.init()
    imageView.delegate = self
  }

  var image: Variant__any_HybridImageSpec___any_HybridImageLoaderSpec_? {
    didSet {
      switch (oldValue, image) {
      case (.first(let previous), .first(let current)) where previous === current:
        return
      case (.second(let previous), .second(let current)) where previous === current:
        return
      case (nil, nil):
        return
      default:
        needsImageUpdate = true
      }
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
    let baseView: any View = self
    baseView.afterUpdate()
    guard needsImageUpdate else { return }
    needsImageUpdate = false
    try updateImage()
  }

  private func updateImage() throws {
    if let previousLoader = imageLoader {
      imageLoader = nil
      try previousLoader.dropImage(forView: self)
    }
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
        try loader.requestImage(forView: self)
      }
    case nil:
      view.image = nil
    }
  }

  func willShow() {
    do {
      try imageLoader?.requestImage(forView: self)
    } catch {
      let cppError = error.toCpp()
      margelo.nitro.GlobalErrorHandler.reportError(.UICallback, cppError)
    }
  }

  func willHide() {
    do {
      try imageLoader?.dropImage(forView: self)
    } catch {
      let cppError = error.toCpp()
      margelo.nitro.GlobalErrorHandler.reportError(.UICallback, cppError)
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
