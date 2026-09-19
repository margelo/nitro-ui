import NitroModulesAppleSwift
import UIKit
import yoga

class HybridView: HybridViewSpec, View {
  let yogaNode: YGNodeRef
  
  let view: UIView
  
  override convenience init() {
    let view = UIView()
    self.init(view: view)
  }
  
  init(view: UIView) {
    self.view = view
    self.yogaNode = YGNodeNew();
  }
  
  deinit {
    YGNodeFree(self.yogaNode)
  }
}
