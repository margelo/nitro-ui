package com.margelo.nitro.renderer

import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorFilter
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PixelFormat
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.drawable.Drawable
import android.view.View

/**
 * The ring between a view's border box and its padding box, used as the view's foreground.
 * Like a CALayer border, it is drawn over the view's content, so an image or a clipped child
 * cannot cover it. The inner corners use the outer radius minus the border width.
 */
internal class BorderDrawable(private val view: View) : Drawable() {
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
  private val path = Path()
  private var width = 0
  private var corners = FloatArray(8)
  private var pathIsCurrent = false

  fun setBorder(pixels: Int, color: Int) {
    if (pixels != width) {
      width = pixels
      pathIsCurrent = false
    }
    paint.color = color
    invalidateSelf()
  }

  fun setCorners(radii: FloatArray) {
    corners = radii
    pathIsCurrent = false
    invalidateSelf()
  }

  override fun onBoundsChange(bounds: Rect) {
    pathIsCurrent = false
  }

  private fun updatePath() {
    path.rewind()
    val outer = RectF(bounds)
    val outerRadii = fitRadii(outer.width(), outer.height(), corners)
    path.addRoundRect(outer, outerRadii, Path.Direction.CW)
    val inner = RectF(outer)
    inner.inset(width.toFloat(), width.toFloat())
    // The opposite direction cuts the padding box out. A border wider than half the view fills it.
    if (!inner.isEmpty) {
      val innerRadii = FloatArray(8) { (outerRadii[it] - width).coerceAtLeast(0f) }
      path.addRoundRect(inner, innerRadii, Path.Direction.CCW)
    }
    pathIsCurrent = true
  }

  override fun draw(canvas: Canvas) {
    if (width <= 0 || Color.alpha(paint.color) == 0 || bounds.isEmpty) return
    if (!pathIsCurrent) updatePath()
    // A foreground is drawn in scrolled content coordinates. Keep the border on the view's frame,
    // as View does for its background. The view is not the callback inside a LayerDrawable.
    val scrollX = view.scrollX
    val scrollY = view.scrollY
    if (scrollX == 0 && scrollY == 0) {
      canvas.drawPath(path, paint)
      return
    }
    canvas.translate(scrollX.toFloat(), scrollY.toFloat())
    canvas.drawPath(path, paint)
    canvas.translate(-scrollX.toFloat(), -scrollY.toFloat())
  }

  override fun setAlpha(alpha: Int) {
    paint.alpha = alpha
    invalidateSelf()
  }

  override fun setColorFilter(colorFilter: ColorFilter?) {
    paint.colorFilter = colorFilter
    invalidateSelf()
  }

  @Deprecated("Deprecated in Java")
  override fun getOpacity() = PixelFormat.TRANSLUCENT
}
