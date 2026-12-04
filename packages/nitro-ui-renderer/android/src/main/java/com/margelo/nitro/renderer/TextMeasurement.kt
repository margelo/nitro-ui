package com.margelo.nitro.renderer

import android.view.View
import android.widget.TextView

internal fun textMeasure(label: TextView): LayoutNode.Measure =
  object : LayoutNode.Measure {
    override fun measure(width: Float, widthMode: Int, height: Float, heightMode: Int): Long {
      val density = label.resources.displayMetrics.density
      val widthSpec = measureSpec(width, widthMode, density)
      val heightSpec = measureSpec(height, heightMode, density)
      // The layout engine measures the content box. Padding is applied later for drawing.
      val left = label.paddingLeft
      val top = label.paddingTop
      val right = label.paddingRight
      val bottom = label.paddingBottom
      label.setPadding(0, 0, 0, 0)
      label.measure(widthSpec, heightSpec)
      val measuredWidth = label.measuredWidth / density
      val measuredHeight = label.measuredHeight / density
      label.setPadding(left, top, right, bottom)
      val rawWidth = measuredWidth.toRawBits()
      val widthBits = rawWidth.toLong()
      val rawHeight = measuredHeight.toRawBits()
      val heightBits = rawHeight.toLong() and 0xffffffffL
      return (widthBits shl 32) or heightBits
    }

    // The first line starts at the top of the content box, whatever the width.
    override fun baseline(width: Float, height: Float): Float {
      val lines = label.layout ?: return 0f
      if (lines.lineCount == 0) return 0f
      return lines.getLineBaseline(0) / label.resources.displayMetrics.density
    }
  }

private fun measureSpec(value: Float, mode: Int, density: Float): Int {
  val pixels: Int
  if (mode == 0) pixels = 0
  else {
    val rounded = kotlin.math.ceil(value * density)
    val integer = rounded.toInt()
    pixels = integer.coerceAtLeast(0)
  }
  val androidMode =
    when (mode) {
      0 -> View.MeasureSpec.UNSPECIFIED
      1 -> View.MeasureSpec.EXACTLY
      else -> View.MeasureSpec.AT_MOST
    }
  return View.MeasureSpec.makeMeasureSpec(pixels, androidMode)
}
