//
//  HybridPanGestureRecognizer.swift
//  NitroUIRenderer
//
//  Created by Hanno Gödecke on 20.10.2026.
//

internal import NitroModules
internal import UIKit

final class HybridPanGestureRecognizer : HybridPanGestureRecognizerSpec, HybridGestureRecognizer {
  var gestureRecognizer: UIPanGestureRecognizer = UIPanGestureRecognizer()
  weak var owner: (any HybridViewSpec)?
  var onPan: any Callback<(any HybridPanGestureRecognizerSpec, any HybridViewSpec), Void>?
  
  override init() throws {
    try super.init()
    let action = #selector(handlePan(_:))
    self.gestureRecognizer.addTarget(self, action: action)
  }

  func dispose() {
    onPan = nil
    disposeGestureRecognizer()
  }

  var maximumNumberOfTouches: Double {
    get {
      return Double(gestureRecognizer.maximumNumberOfTouches)
    }
    set {
      gestureRecognizer.maximumNumberOfTouches = Int(newValue)
    }
  }

  var minimumNumberOfTouches: Double {
    get {
      return Double(gestureRecognizer.minimumNumberOfTouches)
    }
    set {
      gestureRecognizer.minimumNumberOfTouches = Int(newValue)
    }
  }

  func translation(inParent: any HybridViewSpec) throws -> Point {
    let translation = gestureRecognizer.translation(in: inParent.view)
    return Point(translation)
  }

  func velocity(inParent: any HybridViewSpec) throws -> Point {
    let velocity = gestureRecognizer.velocity(in: inParent.view)
    return Point(velocity)
  }
  
  @objc private func handlePan(_ recognizer: UIPanGestureRecognizer) throws {
    guard let owner else { return }
    try onPan?.callSync((self, owner))
  }
}
