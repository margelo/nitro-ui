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
internal import NitroUIErrorReporting

final class HybridScrollView: HybridScrollViewSpec {
  typealias AllowedChildrenType = any ScrollViewContent

  let view: NitroScrollView

  /// Wraps the scroll view's own pan, which UIKit owns.
  private let scrollPan: HybridScrollPanGestureRecognizer

  var panGestureRecognizer: any HybridGestureRecognizerSpec { scrollPan }

  override init() throws {
    let scrollView = NitroScrollView()
    view = scrollView
    scrollPan = try HybridScrollPanGestureRecognizer(scrollView.panGestureRecognizer)
    try super.init()
    scrollPan.owner = self
    view.owner = self
  }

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

  private var onRefresh: (any Callback<(), Void>)?

  func setRefreshControl(onRefresh: any Callback<(), Void>, refreshing: Bool, offset: Double, tint: Double?) throws {
    guard offset.isFinite else { throw RuntimeError("ScrollView refresh indicator offset must be finite.") }
    self.onRefresh = onRefresh
    let control: UIRefreshControl
    if let current = view.refreshControl {
      control = current
    } else {
      control = UIRefreshControl()
      let pull = UIAction { [weak self] _ in
        do {
          try self?.onRefresh?.callSync(())
        } catch {
          UncaughtErrorReporter.report(.uiCallback, error)
        }
      }
      control.addAction(pull, for: .valueChanged)
      view.alwaysBounceVertical = true
      view.refreshControl = control
    }
    control.bounds.origin.y = -offset
    if let tint {
      guard let rgba = UInt32(exactly: tint) else { throw RuntimeError("Invalid refresh indicator color.") }
      control.tintColor = UIColor(rgba: rgba)
    } else {
      control.tintColor = nil
    }
    if refreshing && control.isRefreshing == false {
      control.beginRefreshing()
    } else if refreshing == false && control.isRefreshing {
      control.endRefreshing()
    }
  }

  func clearRefreshControl() throws {
    onRefresh = nil
    guard let control = view.refreshControl else { return }
    control.endRefreshing()
    view.refreshControl = nil
    view.alwaysBounceVertical = false
  }
}
