package com.margelo.nitro.renderer

import android.graphics.Color
import android.view.View
import android.widget.TextView

class HybridLabel
private constructor(private val label: TextView, override val nativeState: ViewState) :
  HybridLabelSpec(), NativeView, ViewOperations by nativeState, ActivityAttachment {
  init {
    nativeState.bind(this)
    AndroidHost.register(this)
  }

  override fun onActivityAttached(activity: androidx.fragment.app.FragmentActivity) {
    val metrics = label.resources.displayMetrics
    val pixels =
      android.util.TypedValue.applyDimension(android.util.TypedValue.COMPLEX_UNIT_SP, 17f, metrics)
    if (label.textSize == pixels) return
    label.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX, pixels)
    nativeState.yogaNode.markDirty()
  }

  override fun onActivityDetached() {}

  override var text: String?
    get() = label.text?.toString()
    set(value) {
      if (label.text?.toString() == value) return
      label.text = value
      nativeState.yogaNode.markDirty()
    }

  companion object : HybridLabelSpec.Companion {
    override fun constructor(): HybridLabel {
      val label = TextView(AndroidHost.context)
      label.setTextColor(Color.BLACK)
      label.textSize = 17f
      label.includeFontPadding = false
      val measure =
        YogaNode.Measure { width, widthMode, height, heightMode ->
          val density = label.resources.displayMetrics.density
          val widthSpec = measureSpec(width, widthMode, density)
          val heightSpec = measureSpec(height, heightMode, density)
          // Yoga passes the content box. Padding is applied later for drawing.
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
          (widthBits shl 32) or heightBits
        }
      val node = YogaNode(measure)
      val state = ViewState(label, node)
      return HybridLabel(label, state)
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
  }
}
