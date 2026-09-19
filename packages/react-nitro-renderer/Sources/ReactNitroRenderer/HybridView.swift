import NitroModulesAppleSwift
import UIKit
import yoga

class HybridView: HybridViewSpec, View {
  let yogaNode: YGNodeRef
  
  let view: UIView
  
  override init() {
    self.view = UIView()
    self.yogaNode = YGNodeNew();
  }
  
  init(view: UIView) {
    self.view = view
    self.yogaNode = YGNodeNew();
  }
}
