//
//  HybridScrollViewContent.swift
//  ReactNitroRenderer
//
//  Created by Hanno Gödecke on 29.09.2026.
//
//  This is expected to be the one and only child of HybridScrollView.
//  It will contain all the ScrollView's content, and will report its size
//  to the UIScrollView as contentSize. This is what makes it scroll, as the
//  content size will be larger than the UIScrollView's bounds.
//


import UIKit
import yoga
import NitroModulesAppleSwift

protocol ScrollViewContent: View {}

class HybridScrollViewContent: HybridScrollViewContentSpec, ScrollViewContent {
  typealias AllowedChildrenType = any View

  let view = UIView()
  let yogaNode = YGNode()

  override init() {
    super.init()
    attachHybridView()
  }

  func setFrame(frame: Frame) throws {
    guard let scrollView = view.superview as? UIScrollView else {
      throw RuntimeError("<ScrollViewContent> must be the direct and only child of <ScrollView>!")
    }
    view.frame = CGRect(x: frame.x,
                        y: frame.y,
                        width: frame.width,
                        height: frame.height)
    scrollView.contentSize = view.frame.size
  }
}
