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

  let view = NativeScrollView()

  let yogaNode: YGNode = YGNode()
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []

  var followBottom: Bool {
    get { return view.followBottom }
    set { view.followBottom = newValue }
  }
}
