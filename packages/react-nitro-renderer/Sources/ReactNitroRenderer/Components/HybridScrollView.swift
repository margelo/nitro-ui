//
//  HybridScrollView.swift
//  ReactNitroRenderer
//
//  Created by Hanno Gödecke on 29.09.2026.
//
// .contentSize is set by HybridScrollViewContent

import Foundation
import UIKit
import yoga
import NitroModules

final class HybridScrollView: HybridScrollViewSpec {
  typealias AllowedChildrenType = any ScrollViewContent

  let view = UIScrollView()
  private var keyboardTap: KeyboardDismissTap?

  var dismissKeyboardOnUnhandledTap: Bool {
    get { keyboardTap != nil }
    set {
      guard newValue != dismissKeyboardOnUnhandledTap else { return }
      if newValue {
        let recognizer = KeyboardDismissTap()
        view.addGestureRecognizer(recognizer)
        keyboardTap = recognizer
      } else if let recognizer = keyboardTap {
        view.removeGestureRecognizer(recognizer)
        keyboardTap = nil
      }
    }
  }

  let yogaNode: YGNode = YGNode()
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []
}

private final class KeyboardDismissTap: UITapGestureRecognizer, UIGestureRecognizerDelegate {
  init() {
    super.init(target: nil, action: nil)
    addTarget(self, action: #selector(dismissKeyboard))
    cancelsTouchesInView = false
    delaysTouchesEnded = false
    delegate = self
  }

  @objc private func dismissKeyboard() {
    view?.window?.endEditing(false)
  }

  func gestureRecognizer(_ gestureRecognizer: UIGestureRecognizer, shouldReceive touch: UITouch) -> Bool {
    var target = touch.view
    while let candidate = target, candidate !== view {
      if candidate is UITextInput { return false }
      if let control = candidate as? UIControl, control.isEnabled { return false }
      target = candidate.superview
    }
    return true
  }

  func gestureRecognizer(_ gestureRecognizer: UIGestureRecognizer, shouldRequireFailureOf other: UIGestureRecognizer) -> Bool {
    guard other is UITapGestureRecognizer, let scrollView = view, let child = other.view else { return false }
    if child === scrollView { return !(other is KeyboardDismissTap) }
    return child.isDescendant(of: scrollView)
  }
}
