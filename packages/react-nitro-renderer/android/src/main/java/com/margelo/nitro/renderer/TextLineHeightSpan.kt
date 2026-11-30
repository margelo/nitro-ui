package com.margelo.nitro.renderer

import android.graphics.Paint
import android.text.style.LineHeightSpan
import kotlin.math.ceil

/** Gives each line its requested height, including the first and last line of a paragraph. */
internal class TextLineHeightSpan(val pixels: Int) : LineHeightSpan {
  override fun chooseHeight(
    text: CharSequence,
    start: Int,
    end: Int,
    spanStartVertical: Int,
    lineVertical: Int,
    metrics: Paint.FontMetricsInt,
  ) {
    val intrinsicHeight = metrics.descent - metrics.ascent
    val leading = pixels - intrinsicHeight
    val above = ceil(leading / 2.0).toInt()
    metrics.ascent -= above
    metrics.descent += leading - above
    if (start == 0) metrics.top = metrics.ascent
    if (end == text.length) metrics.bottom = metrics.descent
  }
}
