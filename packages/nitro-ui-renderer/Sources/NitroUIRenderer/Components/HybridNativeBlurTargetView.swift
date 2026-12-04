internal import NitroModules
internal import UIKit

final class HybridNativeBlurTargetView: HybridNativeBlurTargetViewSpec {
  typealias AllowedChildrenType = any View

  let view = UIView()
  let layoutNode = LayoutNode()
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []
}
