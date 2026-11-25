package com.margelo.nitro.renderer

import android.content.Context
import android.graphics.Rect
import android.view.View
import android.view.ViewTreeObserver
import android.widget.ImageView

internal class VisibleImageView(context: Context) :
  ImageView(context),
  ViewTreeObserver.OnScrollChangedListener,
  ViewTreeObserver.OnGlobalLayoutListener {
  var onSizeChange: (() -> Unit)? = null
  var onVisibility: ((Boolean) -> Unit)? = null
  private val visibleRect = Rect()
  private var visible = false

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    viewTreeObserver.addOnScrollChangedListener(this)
    viewTreeObserver.addOnGlobalLayoutListener(this)
    updateVisibility()
  }

  override fun onDetachedFromWindow() {
    viewTreeObserver.removeOnScrollChangedListener(this)
    viewTreeObserver.removeOnGlobalLayoutListener(this)
    setVisible(false)
    super.onDetachedFromWindow()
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
