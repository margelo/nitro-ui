internal import CoreGraphics
internal import NitroModules
internal import ReactNitroRenderer

final class HybridNavigationSharedElement: HybridNavigationSharedElementSpec {
  typealias AllowedChildrenType = any View

  let view = NavigationSharedElementView(frame: .zero)
  let yogaNode = YGNode()
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []

  var sharedElementId: String? {
    get { return view.sharedElementId }
    set { view.sharedElementId = newValue }
  }
}
