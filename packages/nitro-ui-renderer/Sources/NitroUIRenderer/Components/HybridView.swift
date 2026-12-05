internal import NitroModules
internal import UIKit

final class HybridView: HybridViewSpec {
  typealias AllowedChildrenType = any View

  let layoutNode = LayoutNode()
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []
  var accessibilityAttributes = AccessibilityAttributes()
  
  let view: UIView
  
  init(view: UIView) {
    self.view = view
    // The generated base initializer is empty. Wrapping this UIKit object cannot fail.
    try! super.init()
  }
}
