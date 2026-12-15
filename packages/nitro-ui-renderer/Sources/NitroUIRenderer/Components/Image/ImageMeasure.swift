internal import NitroLayout
internal import UIKit

/// Returns the size of an image view whose image is `natural` points large, or zero in the open dimensions without one.
///
/// A fixed dimension decides the other one through the aspect ratio. Without a fixed dimension the image keeps its
/// natural size, scaled down to the space it has.
func measureImage(
  _ natural: CGSize?, width: Float, widthMode: NLConstraintMode, height: Float, heightMode: NLConstraintMode
) -> NLSize {
  let hasWidth = widthMode == NLMeasureExactly
  let hasHeight = heightMode == NLMeasureExactly
  let widthLimit = widthMode == NLMeasureUndefined ? .infinity : width
  let heightLimit = heightMode == NLMeasureUndefined ? .infinity : height
  guard let natural else { return NLSize(width: hasWidth ? width : 0, height: hasHeight ? height : 0) }
  let naturalWidth = Float(natural.width)
  let naturalHeight = Float(natural.height)
  if hasWidth {
    let scaledHeight = hasHeight ? height : width * naturalHeight / naturalWidth
    return NLSize(width: width, height: min(scaledHeight, heightLimit))
  }
  if hasHeight {
    let scaledWidth = height * naturalWidth / naturalHeight
    return NLSize(width: min(scaledWidth, widthLimit), height: height)
  }
  let scale = min(1, widthLimit / naturalWidth, heightLimit / naturalHeight)
  return NLSize(width: naturalWidth * scale, height: naturalHeight * scale)
}
