//
//  HybridScrollView.swift
//  NitroUIRenderer
//
//  Created by Hanno Gödecke on 29.09.2026.
//
// .contentSize is set by HybridScrollViewContent

import Foundation
import UIKit
import NitroModules

final class HybridScrollView: HybridScrollViewSpec {
  typealias AllowedChildrenType = any ScrollViewContent

  let view = UIScrollView()

  private var scrollDelegate: ScrollEventDelegate?

  func setOnScroll(callback: (any Callback<ScrollEvent, Void>)?) throws {
    scrollDelegate = callback.map(ScrollEventDelegate.init)
    view.delegate = scrollDelegate
  }

  let layoutNode: LayoutNode = LayoutNode()
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []

  var showsVerticalScrollIndicator: Bool {
    get { view.showsVerticalScrollIndicator }
    set { view.showsVerticalScrollIndicator = newValue }
  }

  var showsHorizontalScrollIndicator: Bool {
    get { view.showsHorizontalScrollIndicator }
    set { view.showsHorizontalScrollIndicator = newValue }
  }

  var contentInsetAdjustmentBehavior: ContentInsetAdjustmentBehavior = .automatic {
    didSet {
      switch contentInsetAdjustmentBehavior {
      case .automatic: view.contentInsetAdjustmentBehavior = .automatic
      case .scrollableaxes: view.contentInsetAdjustmentBehavior = .scrollableAxes
      case .never: view.contentInsetAdjustmentBehavior = .never
      case .always: view.contentInsetAdjustmentBehavior = .always
      }
    }
  }

  // Only Android uses this.
  var isNestedScrollingEnabled: Bool?

  func scrollTo(options: ScrollToOptions) throws {
    guard options.x?.isFinite != false, options.y?.isFinite != false else {
      throw RuntimeError("ScrollView offsets must be finite.")
    }
    guard options.x != nil || options.y != nil else { return }
    let insets = view.adjustedContentInset
    var offset = view.contentOffset
    if let x = options.x {
      let minimum = -insets.left
      let maximum = max(minimum, view.contentSize.width - view.bounds.width + insets.right)
      offset.x = min(max(CGFloat(x), minimum), maximum)
    }
    if let y = options.y {
      let minimum = -insets.top
      let maximum = max(minimum, view.contentSize.height - view.bounds.height + insets.bottom)
      offset.y = min(max(CGFloat(y), minimum), maximum)
    }
    view.setContentOffset(offset, animated: options.animated == true)
  }
}
