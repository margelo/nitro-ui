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

class HybridScrollViewContent: HybridScrollViewContentSpec, View {
  let view = UIView()
  let yogaNode = YGNode()

  var frame: Frame {
    get {
      return Frame(x: view.frame.minX,
                   y: view.frame.minY,
                   width: view.frame.width,
                   height: view.frame.height)
    }
    set {
      view.frame = CGRect(x: newValue.x,
                          y: newValue.y,
                          width: newValue.width,
                          height: newValue.height)
      guard let scrollView = view.superview as? UIScrollView else {
        // TODO: I can't throw in property set functions :cold:
        fatalError("<ScrollViewContent> must be the direct and only child of <ScrollView>!");
      }
      scrollView.contentSize = view.frame.size
    }
  }
}
