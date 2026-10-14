internal import NitroModulesAppleSwift
internal import UIKit

final class HybridView: HybridViewSpec, View {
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
