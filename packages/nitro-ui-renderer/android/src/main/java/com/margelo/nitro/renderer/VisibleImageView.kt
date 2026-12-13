package com.margelo.nitro.renderer

import android.content.Context
import android.graphics.Canvas
import android.graphics.Rect
import android.graphics.RectF
import android.view.View
import android.view.ViewTreeObserver
import android.widget.ImageView
import androidx.annotation.RequiresApi

internal class VisibleImageView(context: Context) :
  ImageView(context),
  ViewTreeObserver.OnScrollChangedListener,
  ViewTreeObserver.OnGlobalLayoutListener {
  private var shadows: DropShadowRenderer? = null
  internal val hasDropShadows: Boolean get() = shadows != null
  private var contentClip: ContentClip? = null

  internal fun setDropShadows(options: Array<DropShadowOptions>) {
    if (options.isEmpty()) {
      if (shadows == null) return
      shadows = null
    } else {
      if (!HybridApplication.supportsShadows) {
        throw UnsupportedOperationException("Shadows require Android 12 (API 31) or newer.")
      }
      if (shadows?.matches(options) == true) return
      shadows = DropShadowRenderer(options)
    }
    val state = tag as ViewState
    state.updateClipping()
    invalidate()
  }

  @RequiresApi(31)
  internal fun includeDropShadowBounds(bounds: RectF) {
    val renderer = shadows ?: return
    val state = tag as ViewState
    renderer.includeBounds(bounds, state.density)
  }

  override fun hasOverlappingRendering(): Boolean {
    // All filtered pixels belong to one padded RenderNode, including the original image.
    return shadows == null && super.hasOverlappingRendering()
  }

  override fun draw(canvas: Canvas) {
    val renderer = shadows
    if (renderer == null || !HybridApplication.supportsShadows) {
      super.draw(canvas)
      return
    }
    val state = tag as ViewState
    requireShadowCanvas(canvas)
    val recording = renderer.begin(width, height, state.density)
    if (state.clipsContent && state.cornerPixels.any { it > 0f }) {
      val clip = contentClip ?: ContentClip().also { contentClip = it }
      clip.apply(recording, width, height, state.cornerPixels)
    }
    super.draw(recording)
    renderer.end(canvas)
  }

  var onSizeChange: (() -> Unit)? = null
  var onVisibility: ((Boolean) -> Unit)? = null
    set(value) {
      if (isAttachedToWindow && field != null) stopObserving()
      field = value
      if (isAttachedToWindow && value != null) startObserving()
    }
  private val visibleRect = Rect()
  private var visible = false

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    if (onVisibility != null) startObserving()
  }

  private fun startObserving() {
    viewTreeObserver.addOnScrollChangedListener(this)
    viewTreeObserver.addOnGlobalLayoutListener(this)
    updateVisibility()
  }

  override fun onDetachedFromWindow() {
    if (onVisibility != null) stopObserving()
    super.onDetachedFromWindow()
  }

  private fun stopObserving() {
    viewTreeObserver.removeOnScrollChangedListener(this)
    viewTreeObserver.removeOnGlobalLayoutListener(this)
    setVisible(false)
  }

  override fun onVisibilityChanged(changedView: View, visibility: Int) {
    super.onVisibilityChanged(changedView, visibility)
    if (onVisibility != null) updateVisibility()
  }

  override fun onWindowVisibilityChanged(visibility: Int) {
    super.onWindowVisibilityChanged(visibility)
    if (onVisibility != null) updateVisibility()
  }

  override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
    super.onSizeChanged(w, h, oldw, oldh)
    onSizeChange?.invoke()
  }

  override fun onScrollChanged() = updateVisibility()

  override fun onGlobalLayout() = updateVisibility()

  private fun updateVisibility() {
    // The observer can still deliver a callback from a dispatch already in progress.
    if (onVisibility == null) return
    val next =
      isAttachedToWindow &&
        isShown &&
        windowVisibility == VISIBLE &&
        getGlobalVisibleRect(visibleRect)
    setVisible(next)
  }

  private fun setVisible(next: Boolean) {
    if (visible == next) return
    visible = next
    onVisibility?.invoke(next)
  }
}
