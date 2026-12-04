package com.margelo.nitro.renderer

import android.graphics.BlendMode
import android.graphics.BlendModeColorFilter
import android.graphics.Canvas
import android.graphics.RectF
import android.graphics.RenderEffect
import android.graphics.RenderNode
import android.graphics.Shader
import androidx.annotation.RequiresApi
import kotlin.math.ceil

@RequiresApi(31)
internal class DropShadowRenderer(private val shadows: Array<DropShadowOptions>) {
  private val node = RenderNode("Image drop shadow")
  private var density = 0f
  private var left = 0
  private var right = 0
  private var top = 0
  private var bottom = 0

  fun matches(next: Array<DropShadowOptions>): Boolean = shadows.contentEquals(next)

  init {
    for (shadow in shadows) {
      require(shadow.standardDeviation >= 0.0) { "Drop shadow standardDeviation must be nonnegative." }
      shadowPixels(shadow.offsetX, 1f)
      shadowPixels(shadow.offsetY, 1f)
      shadowPixels(shadow.standardDeviation, 1f)
      ViewState.colorToArgb(shadow.color)
    }
  }

  private fun updateEffects(scale: Float) {
    if (density == scale) return
    var source = RenderEffect.createOffsetEffect(0f, 0f)
    var leftMargin = 0f
    var rightMargin = 0f
    var topMargin = 0f
    var bottomMargin = 0f
    for (shadow in shadows) {
      val dx = shadowPixels(shadow.offsetX, scale)
      val dy = shadowPixels(shadow.offsetY, scale)
      val sigma = shadowPixels(shadow.standardDeviation, scale)
      val color = ViewState.colorToArgb(shadow.color)
      val tint = BlendModeColorFilter(color, BlendMode.SRC_IN)
      var halo = RenderEffect.createColorFilterEffect(tint, source)
      val blur = androidBlurRadius(sigma)
      if (blur > 0) halo = RenderEffect.createBlurEffect(blur, blur, halo, Shader.TileMode.DECAL)
      if (dx != 0f || dy != 0f) halo = RenderEffect.createOffsetEffect(dx, dy, halo)
      source = RenderEffect.createBlendModeEffect(halo, source, BlendMode.SRC_OVER)
      val margin = 4f * sigma
      leftMargin += maxOf(0f, margin - dx)
      rightMargin += maxOf(0f, margin + dx)
      topMargin += maxOf(0f, margin - dy)
      bottomMargin += maxOf(0f, margin + dy)
    }
    left = ceil(leftMargin).toInt()
    right = ceil(rightMargin).toInt()
    top = ceil(topMargin).toInt()
    bottom = ceil(bottomMargin).toInt()
    node.setRenderEffect(source)
    density = scale
  }

  fun includeBounds(bounds: RectF, scale: Float) {
    updateEffects(scale)
    bounds.left -= left
    bounds.right += right
    bounds.top -= top
    bounds.bottom += bottom
  }

  fun begin(width: Int, height: Int, density: Float): Canvas {
    updateEffects(density)
    node.setPosition(-left, -top, width + right, height + bottom)
    val canvas = node.beginRecording()
    canvas.translate(left.toFloat(), top.toFloat())
    canvas.clipRect(0, 0, width, height)
    return canvas
  }

  fun end(canvas: Canvas) {
    node.endRecording()
    canvas.drawRenderNode(node)
  }
}
