internal import NitroModules
internal import UIKit

final class HybridView: HybridViewSpec {
  typealias AllowedChildrenType = any View

  let yogaNode = YGNode()
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []
  
  let view: UIView
  
  override convenience init() throws {
    let view = UIView()
    self.init(view: view)
  }
  
  init(view: UIView) {
    self.view = view
    // The generated base initializer is empty. Wrapping this UIKit object cannot fail.
    try! super.init()
  }
}
