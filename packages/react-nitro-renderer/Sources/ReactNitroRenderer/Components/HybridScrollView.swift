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

class HybridScrollView : HybridScrollViewSpec, View {
  let view = UIScrollView();
  
  let yogaNode: YGNode = YGNode()

  #if DEBUG
  func appendChild(child: any HybridViewSpec) throws {
    guard let child = child as? HybridScrollViewContent else {
      throw RuntimeError("<ScrollView> only accepts <ScrollViewContent> as a direct child. Wrap other views in <ScrollViewContent>.")
    }
    view.addSubview(child.view)
  }

  func insertBefore(child: any HybridViewSpec, beforeChild: any HybridViewSpec) throws {
    guard let child = child as? HybridScrollViewContent else {
      throw RuntimeError("<ScrollView> only accepts <ScrollViewContent> as a direct child. Wrap other views in <ScrollViewContent>.")
    }
    guard let beforeChild = beforeChild as? HybridScrollViewContent else {
      throw RuntimeError("Expected beforeChild to be a <ScrollViewContent>.")
    }
    view.insertSubview(child.view, belowSubview: beforeChild.view)
  }
  #endif
}
