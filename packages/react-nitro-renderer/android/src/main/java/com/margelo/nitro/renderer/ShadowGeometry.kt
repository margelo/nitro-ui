package com.margelo.nitro.renderer

import android.graphics.Canvas
import android.graphics.Path
import android.graphics.RectF
import kotlin.math.abs
import kotlin.math.pow

internal fun requireShadowCanvas(canvas: Canvas) {
  if (!canvas.isHardwareAccelerated) {
    throw UnsupportedOperationException("Android shadows require a hardware-accelerated Canvas.")
  }
}

internal fun shadowPixels(value: Double, density: Float): Float {
  val pixels = (value * density).toFloat()
  require(pixels.isFinite()) { "Shadow lengths must be finite." }
  return pixels
}

// Android's blur radius is converted internally to a Gaussian sigma by Skia.
internal fun androidBlurRadius(sigma: Float): Float = ((sigma - 0.5f) / 0.57735f).coerceAtLeast(0f)

internal fun roundedPath(bounds: RectF, radii: FloatArray): Path {
  val path = Path()
  if (!bounds.isEmpty) path.addRoundRect(bounds, radii, Path.Direction.CW)
  return path
}

internal fun fitRadii(width: Float, height: Float, radii: FloatArray): FloatArray {
  val horizontal = maxOf(radii[0] + radii[2], radii[6] + radii[4])
  val vertical = maxOf(radii[1] + radii[7], radii[3] + radii[5])
  var scale = 1f
  if (horizontal > width) scale = width / horizontal
  if (vertical > height) scale = minOf(scale, height / vertical)
  return FloatArray(8) { radii[it] * scale }
}

// CSS Backgrounds, section 6.1.1 preserves the sharpness of small corners under spread.
internal fun spreadRadius(radius: Float, spread: Float): Float {
  val distance = abs(spread)
  val factor = if (radius < distance) 1f + (radius / distance - 1f).pow(3) else 1f
  return (radius + spread * factor).coerceAtLeast(0f)
}

internal class ContentClip {
  private var width = -1
  private var height = -1
  private var corners: FloatArray? = null
  private val path = Path()

  fun apply(canvas: Canvas, w: Int, h: Int, radii: FloatArray) {
    if (width != w || height != h || corners !== radii) {
      width = w
      height = h
      corners = radii
      path.rewind()
      val bounds = RectF(0f, 0f, w.toFloat(), h.toFloat())
      path.addRoundRect(bounds, radii, Path.Direction.CW)
    }
    canvas.clipPath(path)
  }
}
