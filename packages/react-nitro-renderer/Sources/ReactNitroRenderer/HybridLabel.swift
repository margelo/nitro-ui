import NitroModulesAppleSwift
import UIKit
import yoga

class HybridLabel: HybridLabelSpec, View {
  let view = UILabel()
  let yogaNode: YGNodeRef = YGNodeNew()
  
  var text: String? {
    get {
      return view.text
    }
    set {
      view.text = newValue
    }
  }
}
