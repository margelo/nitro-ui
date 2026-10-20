internal import NitroModulesAppleSwift
internal import UIKit
internal import yoga

final class HybridLabel: HybridLabelSpec {
  typealias AllowedChildrenType = Never

  let view: LabelView
  let yogaNode: YGNode
  var parentReference: (any HybridViewSpec)?
  var parentGeneration: UInt64 = 0
  var childrenGeneration: UInt64 = 0

  override init() {
    let label = LabelView()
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

  func setFrame(frame: Frame) throws {
    // setFrame gets called when we are done calculating the layout
    // For the text content we have to consider any insets, which we are applying here
    let top = contentInset(for: .top)
    let left = contentInset(for: .left)
    let bottom = contentInset(for: .bottom)
    let right = contentInset(for: .right)
    view.contentInsets = UIEdgeInsets(top: top, left: left, bottom: bottom, right: right)
    view.bounds.size = CGSize(width: frame.width, height: frame.height)
    view.center = CGPoint(x: frame.x + frame.width / 2,
                          y: frame.y + frame.height / 2)
  }

  private func contentInset(for edge: YGEdge) -> CGFloat {
    let border = YGNodeLayoutGetBorder(yogaNode.ref, edge)
    let padding = YGNodeLayoutGetPadding(yogaNode.ref, edge)
    let inset = border + padding
    return CGFloat(inset)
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

final class LabelView: UILabel {
  var contentInsets: UIEdgeInsets = .zero {
    didSet {
      guard contentInsets != oldValue else { return }
      setNeedsDisplay()
    }
  }

  override func drawText(in rect: CGRect) {
    let contentRect = rect.inset(by: contentInsets)
    super.drawText(in: contentRect)
  }
}
