package com.margelo.nitro.renderer

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.view.View

class MaskedViewGroup(context: Context) : NitroViewGroup(context) {
  private val maskPaint = Paint(Paint.ANTI_ALIAS_FLAG)

  // Only drawing differs from the plain group.
  override val placesChildrenFromFrames: Boolean get() = true

  init {
    maskPaint.xfermode = PorterDuffXfermode(PorterDuff.Mode.DST_IN)
  }

  override fun drawChild(canvas: Canvas, child: View, drawingTime: Long): Boolean {
    if (child === getChildAt(0)) return false
    return super.drawChild(canvas, child, drawingTime)
  }

  override fun draw(canvas: Canvas) {
    val mask = getChildAt(0)
    if (mask == null) {
      super.draw(canvas)
      return
    }
    if (mask.visibility != View.VISIBLE) return
    val right = width.toFloat()
    val bottom = height.toFloat()
    val contentLayer = canvas.saveLayer(0f, 0f, right, bottom, null)
    super.draw(canvas)
    // A full-size transparent layer clears content outside the mask's painted pixels.
    val maskLayer = canvas.saveLayer(0f, 0f, right, bottom, maskPaint)
    super.drawChild(canvas, mask, drawingTime)
    canvas.restoreToCount(maskLayer)
    canvas.restoreToCount(contentLayer)
  }
}
