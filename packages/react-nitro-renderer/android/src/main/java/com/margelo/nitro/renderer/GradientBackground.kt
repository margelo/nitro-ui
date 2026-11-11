package com.margelo.nitro.renderer

import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Rect
import android.graphics.Shader
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.ShapeDrawable
import android.graphics.drawable.shapes.RectShape
import android.graphics.drawable.shapes.RoundRectShape

internal class GradientBackground : ShapeDrawable() {
  val border = GradientDrawable()
  private var colors: IntArray? = null
  private var locations: FloatArray? = null
  private var startX = 0.5f
  private var startY = 0f
  private var endX = 0.5f
  private var endY = 1f

  init {
    shape = RectShape()
    paint.isAntiAlias = true
    paint.color = Color.TRANSPARENT
  }

  fun update(gradient: LinearGradientOptions) {
    val colors = gradient.colors
    require(colors.size >= 2) { "Linear gradients require at least two colors." }
    val nativeColors = IntArray(colors.size) { index ->
      val color = colors[index]
      ViewState.colorToArgb(color)
    }

    val locations = gradient.locations
    val nativeLocations: FloatArray?
    if (locations == null) {
      nativeLocations = null
    } else {
      require(locations.size == colors.size) { "Gradient locations must match the number of colors." }
      var previous = 0.0
      nativeLocations = FloatArray(locations.size) { index ->
        val location = locations[index]
        require(location.isFinite() && location >= previous && location <= 1) {
          "Gradient locations must be ascending values between zero and one."
        }
        previous = location
        location.toFloat()
      }
    }

    val start = gradient.start
    val end = gradient.end
    val startX = start?.x?.toFloat() ?: 0.5f
    val startY = start?.y?.toFloat() ?: 0f
    val endX = end?.x?.toFloat() ?: 0.5f
    val endY = end?.y?.toFloat() ?: 1f
    require(startX.isFinite() && startY.isFinite() && endX.isFinite() && endY.isFinite()) {
      "Gradient coordinates must be finite."
    }

    this.colors = nativeColors
    this.locations = nativeLocations
    this.startX = startX
    this.startY = startY
    this.endX = endX
    this.endY = endY
    updateShader()
    invalidateSelf()
  }

  fun setCorners(radii: FloatArray) {
    border.cornerRadii = radii
    shape = RoundRectShape(radii, null, null)
  }

  override fun onBoundsChange(bounds: Rect) {
    super.onBoundsChange(bounds)
    updateShader()
  }

  private fun updateShader() {
    val colors = colors ?: return
    val bounds = bounds
    if (bounds.isEmpty) return
    val pixelWidth = bounds.width()
    val pixelHeight = bounds.height()
    val shader = LinearGradient(
      startX * pixelWidth,
      startY * pixelHeight,
      endX * pixelWidth,
      endY * pixelHeight,
      colors,
      locations,
      Shader.TileMode.CLAMP,
    )
    paint.color = Color.WHITE
    paint.shader = shader
  }
}
