internal import NitroModules
internal import NitroUIRenderer
internal import UIKit

final class HybridNativeLiquidGlassView: HybridNativeLiquidGlassViewSpec {
  typealias AllowedChildrenType = any View

  let view = LiquidGlassEffectView(effect: nil)
  let layoutNode = LayoutNode()
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []
  var accessibilityAttributes = AccessibilityAttributes()

  override init() throws {
    try super.init()
    view.updateEffect()
  }

  var effect: LiquidGlassEffect = .regular {
    didSet {
      view.glassEffect = effect
      view.updateEffect()
    }
  }

  var interactive = false {
    didSet {
      view.isInteractive = interactive
      view.replaceEffect()
    }
  }

  private var needsTintUpdate = false
  var tintColor: Double? {
    didSet { needsTintUpdate = true }
  }

  func afterUpdate() throws {
    guard needsTintUpdate else { return }
    view.glassTintColor = try tintColor.map(UIColor.init(rgba:))
    needsTintUpdate = false
    view.updateEffect()
  }

  var colorScheme: LiquidGlassColorScheme = .system {
    didSet {
      switch colorScheme {
      case .light:
        view.overrideUserInterfaceStyle = .light
      case .dark:
        view.overrideUserInterfaceStyle = .dark
      case .system:
        view.overrideUserInterfaceStyle = .unspecified
      }
    }
  }

  var animated = true {
    didSet { view.animatesChanges = animated }
  }

  var animationDuration: Double? {
    didSet { view.animationDuration = animationDuration }
  }

  // UIKit requires subviews of a visual effect view to go into its contentView.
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
