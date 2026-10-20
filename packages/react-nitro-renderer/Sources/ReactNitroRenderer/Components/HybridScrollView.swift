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
import NitroModulesAppleSwift

final class HybridScrollView: HybridScrollViewSpec {
  typealias AllowedChildrenType = any ScrollViewContent

  let view = UIScrollView();

  let yogaNode: YGNode = YGNode()
  var parentReference: (any HybridViewSpec)?
  var parentGeneration: UInt64 = 0
  var childrenGeneration: UInt64 = 0
}
