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
    super.init()

//    // Add the pointer to this view to the yoga node, so we can get the view from the node
//    // As the node is held by this HybridView, unretained is fine/correct.
//    let reference = Unmanaged.passUnretained(self)
//    let context = reference.toOpaque()
//    YGNodeSetContext(yogaNode, context)
  }
  
  deinit {
    YGNodeFree(self.yogaNode)
  }
}
