internal import NitroModules
internal import NitroUIRenderer
internal import UIKit

final class HybridNativeLiquidGlassContainerView: HybridNativeLiquidGlassContainerViewSpec {
  typealias AllowedChildrenType = any View

  let view = UIVisualEffectView(effect: nil)
  let layoutNode = LayoutNode()
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []
  var accessibilityAttributes = AccessibilityAttributes()

  var spacing: Double = 0 {
    didSet { updateEffect() }
  }

  override init() throws {
    try super.init()
    updateEffect()
  }

  private func updateEffect() {
    guard #available(iOS 26.0, *) else {
      return
    }
    let effect = UIGlassContainerEffect()
    effect.spacing = spacing
    view.effect = effect
  }

  // Glass views merge when they are subviews of the container's contentView.
  func appendChild(child: any HybridViewSpec) throws {
    view.contentView.addSubview(child.view)
    child.parentReference = self
  }

  func insertBefore(child: any HybridViewSpec, beforeChild: any HybridViewSpec) throws {
    if child === beforeChild {
      return
    }
    view.contentView.insertSubview(child.view, belowSubview: beforeChild.view)
    child.parentReference = self
  }

  func removeChild(child: any HybridViewSpec) throws {
    child.view.removeFromSuperview()
    child.parentReference = nil
  }
}
