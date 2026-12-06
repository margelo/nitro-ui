package com.margelo.nitro.renderer

import android.content.Context
import android.graphics.Canvas
import android.graphics.RectF
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import androidx.annotation.RequiresApi
import kotlin.math.roundToInt

open class NitroViewGroup(context: Context) : ViewGroup(context), GestureHost {
  private var shadows: BoxShadowRenderer? = null
  internal val hasBoxShadows: Boolean get() = shadows != null
  private var contentClip: ContentClip? = null

  internal fun setBoxShadows(options: Array<BoxShadowOptions>, useRenderEffectForOutsets: Boolean) {
    if (options.isEmpty()) {
      if (shadows == null) return
      shadows = null
    } else {
      if (!HybridApplication.supportsShadows) {
        throw UnsupportedOperationException("Shadows require Android 12 (API 31) or newer.")
      }
      if (shadows?.matches(options, useRenderEffectForOutsets) == true) return
      shadows = BoxShadowRenderer(options, useRenderEffectForOutsets)
      paintAlpha = (alpha * 255).toInt()
    }
    val state = tag as ViewState
    state.updateClipping()
    invalidate()
  }

  @RequiresApi(31)
  internal fun includeBoxShadowBounds(bounds: RectF) {
    val renderer = shadows ?: return
    val state = tag as ViewState
    renderer.update(width, height, state)
    bounds.union(renderer.visualBounds)
  }

  private var paintAlpha = 255

  override fun onDescendantInvalidated(child: View, target: View) {
    // A transform can change an overflow-visible child's extent without rerecording its parent.
    if (shadows != null && paintAlpha < 255) {
      val state = tag as? ViewState
      if (state?.clipsContent == false) invalidate()
    }
    super.onDescendantInvalidated(child, target)
  }

  override fun onSetAlpha(alpha: Int): Boolean {
    if (shadows == null) return super.onSetAlpha(alpha)
    paintAlpha = alpha
    return true
  }

  override fun draw(canvas: Canvas) {
    val renderer = shadows
    if (renderer == null || !HybridApplication.supportsShadows) {
      super.draw(canvas)
      return
    }
    val state = tag as ViewState
    requireShadowCanvas(canvas)
    renderer.update(width, height, state)
    // Android's implicit alpha layer is bounded by the layout frame, cropping the outset.
    val save = if (paintAlpha < 255) {
      val bounds = renderer.opacityBounds(this, state)
      canvas.saveLayerAlpha(bounds, paintAlpha)
    } else 0
    renderer.drawOutsets(canvas)
    super.draw(canvas)
    if (save != 0) canvas.restoreToCount(save)
  }

  override fun dispatchDraw(canvas: Canvas) {
    val renderer = shadows
    if (renderer != null && HybridApplication.supportsShadows) {
      renderer.drawInsets(canvas)
    }
    val state = tag as? ViewState
    if (state?.clipsContent != true) {
      super.dispatchDraw(canvas)
      return
    }
    val save = canvas.save()
    if (state.cornerPixels.any { it > 0f } && !clipToOutline) {
      val clip = contentClip ?: ContentClip().also { contentClip = it }
      clip.apply(canvas, width, height, state.cornerPixels)
    } else {
      canvas.clipRect(0, 0, width, height)
    }
    super.dispatchDraw(canvas)
    canvas.restoreToCount(save)
  }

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

  internal var measuresChildren = true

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
    if (!measuresChildren) return
    for (index in 0 until childCount) {
      val child = getChildAt(index)
      val state = child.tag as ViewState
      val pixelWidth = (state.layoutFrame.width * state.density).roundToInt()
      val pixelHeight = (state.layoutFrame.height * state.density).roundToInt()
      val width = pixelWidth.coerceAtLeast(0)
      val height = pixelHeight.coerceAtLeast(0)
      // A child with no area draws nothing, and its frame is often not set yet. A TextView
      // measured at width 0 puts one character on each line, which blocks for seconds on long text.
      if (width == 0 || height == 0) continue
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
      // The frame, not the measured size: a child with no area is not measured.
      val width = (state.layoutFrame.width * state.density).roundToInt().coerceAtLeast(0)
      val height = (state.layoutFrame.height * state.density).roundToInt().coerceAtLeast(0)
      child.layout(x, y, x + width, y + height)
    }
  }
}
