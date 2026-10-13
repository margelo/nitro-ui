internal import NitroModulesAppleSwift
internal import UIKit

final class HybridView: HybridViewSpec {
  typealias AllowedChildrenType = any View

  let yogaNode = YGNode()
  
  let view: UIView
  var borderRadiusState = BorderRadiusState()
  
  override convenience init() {
    let view = UIView()
    self.init(view: view)
  }
  
  init(view: UIView) {
    self.view = view
  }
}
