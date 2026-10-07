internal import NitroModulesAppleSwift
internal import UIKit
internal import yoga

class HybridLabel: HybridLabelSpec, View {
  typealias AllowedChildrenType = Never

  let view: UILabel
  let yogaNode: YGNode

  override init() {
    let label = UILabel()
    view = label
    
    yogaNode = YGNode(measure: { width, widthMode, height, heightMode in
      let availableWidth = widthMode == .undefined
        ? CGFloat.greatestFiniteMagnitude
        : CGFloat(width)
      let availableHeight = heightMode == .undefined
        ? CGFloat.greatestFiniteMagnitude
        : CGFloat(height)
      let availableSize = CGSize(width: availableWidth, height: availableHeight)
      let measuredSize = label.sizeThatFits(availableSize)
      var measuredWidth = Float(measuredSize.width)
      var measuredHeight = Float(measuredSize.height)

      if widthMode == .exactly {
        measuredWidth = width
      } else if widthMode == .atMost {
        measuredWidth = min(measuredWidth, width)
      }

      if heightMode == .exactly {
        measuredHeight = height
      } else if heightMode == .atMost {
        measuredHeight = min(measuredHeight, height)
      }

      return YGSize(width: measuredWidth, height: measuredHeight)
    })
    super.init()
  }
  
  var text: String? {
    get {
      return view.text
    }
    set {
      guard view.text != newValue else { return }
      view.text = newValue
      YGNodeMarkDirty(yogaNode.ref)
    }
  }
}
