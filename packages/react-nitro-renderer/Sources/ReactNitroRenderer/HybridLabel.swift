import NitroModulesAppleSwift
import UIKit
import yoga

class HybridLabel: HybridLabelSpec, View {
  let view: UILabel
  let yogaNode: YGNode

  override init() {
    let label = UILabel()
    view = label
    
    yogaNode = YGNode(measure: { _, _, _, _ in
      let width = Float(label.frame.width)
      let height = Float(label.frame.height)
      return YGSize(width: width, height: height)
    })
    super.init()
  }
  
  var text: String? {
    get {
      return view.text
    }
    set {
      view.text = newValue
      view.sizeToFit()
    }
  }
}
