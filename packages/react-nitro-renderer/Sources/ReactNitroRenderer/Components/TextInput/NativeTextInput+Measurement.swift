internal import UIKit
internal import yoga

extension NativeTextInput where Self: UIView {
  func makeMeasuredYogaNode() -> YGNode {
    return YGNode(measure: { width, widthMode, height, heightMode in
      let availableWidth = widthMode == .undefined ? CGFloat.greatestFiniteMagnitude : CGFloat(width)
      let availableHeight = heightMode == .undefined ? CGFloat.greatestFiniteMagnitude : CGFloat(height)
      // Yoga owns padding and borders; UIKit includes the cached insets in its fitting size.
      let horizontalInsets = self.contentInsets.left + self.contentInsets.right
      let verticalInsets = self.contentInsets.top + self.contentInsets.bottom
      let fittingSize = CGSize(width: availableWidth + horizontalInsets, height: availableHeight + verticalInsets)
      let measuredSize = self.sizeThatFits(fittingSize)
      let contentWidth = ceil(measuredSize.width - horizontalInsets)
      let contentHeight = ceil(measuredSize.height - verticalInsets)
      var measuredWidth = Float(contentWidth)
      var measuredHeight = Float(contentHeight)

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
  }
}
