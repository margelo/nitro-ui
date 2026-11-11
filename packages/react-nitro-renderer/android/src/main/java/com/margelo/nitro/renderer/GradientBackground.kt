package com.margelo.nitro.renderer

import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Rect
import android.graphics.Shader
import android.graphics.drawable.ShapeDrawable
import android.graphics.drawable.shapes.RectShape

class GradientBackground : ShapeDrawable() {
  private var colors: IntArray? = null
  private var locations: FloatArray? = null
  private var start = Point(0.5, 0.0)
  private var end = Point(0.5, 1.0)

  init {
    shape = RectShape()
    paint.isAntiAlias = true
    paint.color = Color.TRANSPARENT
  }

  fun update(colors: IntArray, locations: FloatArray?, start: Point, end: Point) {
    this.colors = colors
    this.locations = locations
    this.start = start
    this.end = end
    updateShader()
    invalidateSelf()
  }

  override fun onBoundsChange(bounds: Rect) {
    super.onBoundsChange(bounds)
    updateShader()
  }

  private fun updateShader() {
    val colors = colors ?: return
    val pixelWidth = bounds.width()
    val pixelHeight = bounds.height()
    val width = pixelWidth.toFloat()
    val height = pixelHeight.toFloat()
    val startX = start.x.toFloat() * width
    val startY = start.y.toFloat() * height
    val endX = end.x.toFloat() * width
    val endY = end.y.toFloat() * height
    paint.color = Color.WHITE
    paint.shader = LinearGradient(startX, startY, endX, endY, colors, locations, Shader.TileMode.CLAMP)
  }
}
