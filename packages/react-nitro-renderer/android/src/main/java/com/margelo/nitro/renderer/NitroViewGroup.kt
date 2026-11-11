package com.margelo.nitro.renderer

import android.content.Context
import android.view.MotionEvent
import android.view.ViewGroup
import kotlin.math.roundToInt

open class NitroViewGroup(context: Context) : ViewGroup(context), GestureHost {
  // Lists can defer their cell layout beyond the normal View layout pass.
  internal open val hasPendingLayout: Boolean get() = false

  override var observeTouch: ((MotionEvent) -> Unit)? = null

  override fun dispatchTouchEvent(event: MotionEvent): Boolean {
    if (!isEnabled) return false
    observeTouch?.invoke(event)
    val handled = super.dispatchTouchEvent(event)
    return handled || observeTouch != null
  }

  override fun onTouchEvent(event: MotionEvent): Boolean {
    if (observeTouch != null) return true
    return super.onTouchEvent(event)
  }

  init {
    clipChildren = false
    clipToPadding = false
  }

  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
    val state = tag as ViewState
    val desiredWidth = state.layoutFrame.width
    val desiredHeight = state.layoutFrame.height
    val density = resources.displayMetrics.density
    val width =
      if (MeasureSpec.getMode(widthMeasureSpec) == MeasureSpec.UNSPECIFIED)
        (desiredWidth * density).roundToInt()
      else MeasureSpec.getSize(widthMeasureSpec)
    val height =
      if (MeasureSpec.getMode(heightMeasureSpec) == MeasureSpec.UNSPECIFIED)
        (desiredHeight * density).roundToInt()
      else MeasureSpec.getSize(heightMeasureSpec)
    setMeasuredDimension(width, height)
    for (index in 0 until childCount) {
      val child = getChildAt(index)
      val state = child.tag as ViewState
      val pixelWidth = (state.layoutFrame.width * state.density).roundToInt()
      val pixelHeight = (state.layoutFrame.height * state.density).roundToInt()
      val width = pixelWidth.coerceAtLeast(0)
      val height = pixelHeight.coerceAtLeast(0)
      val widthSpec = MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY)
      val heightSpec = MeasureSpec.makeMeasureSpec(height, MeasureSpec.EXACTLY)
      child.measure(widthSpec, heightSpec)
    }
  }

  override fun onLayout(changed: Boolean, l: Int, t: Int, r: Int, b: Int) {
    for (index in 0 until childCount) {
      val child = getChildAt(index)
      val state = child.tag as ViewState
      val x = (state.layoutFrame.x * state.density).roundToInt()
      val y = (state.layoutFrame.y * state.density).roundToInt()
      child.layout(x, y, x + child.measuredWidth, y + child.measuredHeight)
    }
  }
}
