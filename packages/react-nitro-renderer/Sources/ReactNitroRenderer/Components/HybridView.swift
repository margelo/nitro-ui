internal import NitroModulesAppleSwift
internal import UIKit

final class HybridView: HybridViewSpec {
  typealias AllowedChildrenType = any View

  let yogaNode = YGNode()
  var parentReference: (any HybridViewSpec)?
  var parentGeneration: UInt64 = 0
  var childrenGeneration: UInt64 = 0
  
  let view: UIView
  
  override convenience init() {
    let view = UIView()
    self.init(view: view)
  }
  
  init(view: UIView) {
    self.view = view
  }
}
