internal import NitroModules
internal import UIKit

final class HybridContainerView: HybridContainerViewSpec {
  typealias AllowedChildrenType = any View

  let view = NativeContainerView()
  let layoutNode = LayoutNode()
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []
  var accessibilityAttributes = AccessibilityAttributes()

  var cornerRadius: Double {
    get { view.requestedCornerRadius }
    set { view.requestedCornerRadius = newValue }
  }

  override init() throws {
    try super.init()
  }

  func setBackgroundGradient(gradient: LinearGradientOptions) throws {
    try view.setBackgroundGradient(gradient)
  }

  func setBoxShadows(shadows: [BoxShadowOptions], renderEffectOnAndroid _: Bool?) throws {
    try view.setBoxShadows(shadows)
  }
}
