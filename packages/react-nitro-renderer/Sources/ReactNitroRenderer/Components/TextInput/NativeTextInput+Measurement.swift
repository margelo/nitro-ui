internal import UIKit
internal import Starlight

extension NativeTextInput where Self: UIView {
  func makeMeasuredLayoutNode() -> LayoutNode {
    return LayoutNode(measure: { width, widthMode, height, heightMode in
      let availableWidth = widthMode == SLMeasureUndefined ? CGFloat.greatestFiniteMagnitude : CGFloat(width)
      let availableHeight = heightMode == SLMeasureUndefined ? CGFloat.greatestFiniteMagnitude : CGFloat(height)
      // UIKit includes the layout node’s cached padding and borders in its fitting size.
      let horizontalInsets = self.contentInsets.left + self.contentInsets.right
      let verticalInsets = self.contentInsets.top + self.contentInsets.bottom
      let fittingSize = CGSize(width: availableWidth + horizontalInsets, height: availableHeight + verticalInsets)
      let measuredSize = self.sizeThatFits(fittingSize)
      let contentWidth = ceil(measuredSize.width - horizontalInsets)
      let contentHeight = ceil(measuredSize.height - verticalInsets)
      var measuredWidth = Float(contentWidth)
      var measuredHeight = Float(contentHeight)

      if widthMode == SLMeasureExactly {
        measuredWidth = width
      } else if widthMode == SLMeasureAtMost {
        measuredWidth = min(measuredWidth, width)
      }
      if heightMode == SLMeasureExactly {
        measuredHeight = height
      } else if heightMode == SLMeasureAtMost {
        measuredHeight = min(measuredHeight, height)
      }
      return SLSize(width: measuredWidth, height: measuredHeight)
    })
  }
}
