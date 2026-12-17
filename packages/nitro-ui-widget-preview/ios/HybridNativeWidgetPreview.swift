internal import NitroModules
internal import NitroUIRenderer
internal import NitroUISwiftUI
internal import SwiftUI
internal import UIKit

/// Container view that keeps the hosted SwiftUI controller attached to its nearest parent controller
/// and flushes coalesced property updates once per layout pass.
private final class WidgetPreviewContainerView: UIView {
  weak var owner: HybridNativeWidgetPreview?

  override func didMoveToWindow() {
    super.didMoveToWindow()
    owner?.syncHostContainment()
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    owner?.flushUpdateIfNeeded()
  }
}

/// Hosts a widget's SwiftUI tree in the app. Controls draw their labels only, since their actions
/// belong to the widget extension.
final class HybridNativeWidgetPreview: HybridNativeWidgetPreviewSpec {
  typealias AllowedChildrenType = Never

  private let container = WidgetPreviewContainerView()
  var view: UIView { container }
  let layoutNode = LayoutNode()
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []
  private let host = UIHostingController(rootView: AnyView(EmptyView()))
  private var needsUpdate = false

  override init() throws {
    try super.init()
    container.owner = self
    container.clipsToBounds = true
    container.layer.cornerCurve = .continuous
    if #available(iOS 16.4, *) {
      host.safeAreaRegions = []
    }
    host.view.backgroundColor = .clear
    host.view.frame = container.bounds
    host.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    container.addSubview(host.view)
  }

  var tree: (any HybridSwiftUITreeSpec)? {
    didSet { scheduleUpdate() }
  }

  var widgetBackground: String? {
    didSet { scheduleUpdate() }
  }

  var redacted = false {
    didSet { scheduleUpdate() }
  }

  var continuousCornerRadius: Double = 0 {
    didSet { container.layer.cornerRadius = CGFloat(continuousCornerRadius) }
  }

  var contentPadding: Double = 16 {
    didSet { scheduleUpdate() }
  }

  fileprivate func syncHostContainment() {
    if container.window == nil {
      if host.parent != nil {
        host.willMove(toParent: nil)
        host.removeFromParent()
      }
      return
    }
    var responder: UIResponder? = container.next
    while let current = responder {
      if let parentController = current as? UIViewController {
        if host.parent !== parentController {
          if host.parent != nil {
            host.willMove(toParent: nil)
            host.removeFromParent()
          }
          parentController.addChild(host)
          host.didMove(toParent: parentController)
        }
        return
      }
      responder = current.next
    }
  }

  private func scheduleUpdate() {
    needsUpdate = true
    container.setNeedsLayout()
  }

  fileprivate func flushUpdateIfNeeded() {
    guard needsUpdate else { return }
    needsUpdate = false
    update()
  }

  private func update() {
    let background = widgetBackground.map { Color(nitroColor: $0) } ?? Color(uiColor: .systemBackground)
    guard let tree else {
      host.rootView = AnyView(background.ignoresSafeArea())
      return
    }
    host.rootView = AnyView(
      SwiftUITreeView(tree: tree)
        .padding(CGFloat(max(contentPadding, 0)))
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .redacted(reason: redacted ? .placeholder : [])
        .background(background)
        .ignoresSafeArea()
    )
  }

  func dispose() {
    if host.parent != nil {
      host.willMove(toParent: nil)
      host.removeFromParent()
    }
    host.rootView = AnyView(EmptyView())
    tree = nil
    container.owner = nil
  }
}
