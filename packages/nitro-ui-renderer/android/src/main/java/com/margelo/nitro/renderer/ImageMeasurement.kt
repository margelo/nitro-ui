package com.margelo.nitro.renderer

/**
 * Sizes an image view from its natural size, or leaves the open dimensions at zero without one.
 *
 * A fixed dimension decides the other one through the aspect ratio. Without a fixed dimension the image keeps its
 * natural size, scaled down to the space it has.
 */
internal fun imageMeasure(view: VisibleImageView): LayoutNode.Measure =
  LayoutNode.Measure { width, widthMode, height, heightMode ->
    view.sizesLayout = true
    measureImage(view.naturalWidth, view.naturalHeight, width, widthMode, height, heightMode)
  }

internal fun measureImage(
  naturalWidth: Float,
  naturalHeight: Float,
  width: Float,
  widthMode: Int,
  height: Float,
  heightMode: Int,
): Long {
  val hasWidth = widthMode == LayoutNode.MEASURE_EXACTLY
  val hasHeight = heightMode == LayoutNode.MEASURE_EXACTLY
  val widthLimit = if (widthMode == LayoutNode.MEASURE_UNDEFINED) Float.POSITIVE_INFINITY else width
  val heightLimit = if (heightMode == LayoutNode.MEASURE_UNDEFINED) Float.POSITIVE_INFINITY else height
  if (naturalWidth <= 0 || naturalHeight <= 0) {
    return LayoutNode.measuredSize(if (hasWidth) width else 0f, if (hasHeight) height else 0f)
  }
  if (hasWidth) {
    val scaledHeight = if (hasHeight) height else width * naturalHeight / naturalWidth
    return LayoutNode.measuredSize(width, minOf(scaledHeight, heightLimit))
  }
  if (hasHeight) {
    val scaledWidth = height * naturalWidth / naturalHeight
    return LayoutNode.measuredSize(minOf(scaledWidth, widthLimit), height)
  }
  val scale = minOf(1f, widthLimit / naturalWidth, heightLimit / naturalHeight)
  return LayoutNode.measuredSize(naturalWidth * scale, naturalHeight * scale)
}
