internal import NitroModulesAppleSwift
internal import UIKit

class HybridView: HybridViewSpec, View {
  typealias AllowedChildrenType = any View

  let yogaNode = YGNode()
  
  let view: UIView
  
  override convenience init() {
    let view = UIView()
    self.init(view: view)
  }
  
  init(view: UIView) {
    self.view = view
  }
}
