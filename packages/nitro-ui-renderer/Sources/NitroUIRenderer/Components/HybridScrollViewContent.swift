//
//  HybridScrollViewContent.swift
//  NitroUIRenderer
//
//  Created by Hanno Gödecke on 29.09.2026.
//
//  This is expected to be the one and only child of HybridScrollView.
//  It will contain all the ScrollView's content, and will report its size
//  to the UIScrollView as contentSize. This is what makes it scroll, as the
//  content size will be larger than the UIScrollView's bounds.
//


import UIKit
import NitroModules

protocol ScrollViewContent: View {}

final class HybridScrollViewContent: HybridScrollViewContentSpec, ScrollViewContent {
  typealias AllowedChildrenType = any View

  let view = UIView()
  let layoutNode = LayoutNode()
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []
  var accessibilityAttributes = AccessibilityAttributes()

  func setFrame(frame: Frame) throws {
    guard let parent, let scrollView = parent.view as? UIScrollView else {
      throw RuntimeError("<ScrollViewContent> must be the direct and only child of <ScrollView>!")
    }
    view.bounds.size = CGSize(width: frame.width, height: frame.height)
    view.center = CGPoint(x: frame.x + frame.width / 2,
                          y: frame.y + frame.height / 2)
    scrollView.contentSize = CGSize(width: max(0, frame.x + frame.width),
                                    height: max(0, frame.y + frame.height))
  }
}
