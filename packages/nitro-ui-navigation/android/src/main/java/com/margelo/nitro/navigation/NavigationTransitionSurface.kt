package com.margelo.nitro.navigation

import android.graphics.Outline
import android.graphics.Color
import android.graphics.Rect
import android.graphics.drawable.ColorDrawable
import android.view.View
import android.view.ViewOutlineProvider

internal class NavigationTransitionSurface(val view: View) {
  private val translationX = view.translationX
  private val translationY = view.translationY
  private val scaleX = view.scaleX
  private val scaleY = view.scaleY
  private val alpha = view.alpha
  private val clipToOutline = view.clipToOutline
  private val originalOutline = view.outlineProvider
  private val rotationY = view.rotationY
  private val clip = view.clipBounds
  private val foreground = view.foreground
  private val dim = ColorDrawable(Color.BLACK)
  private var radius = 0f
  val isAtRest: Boolean
    get() = view.translationX == translationX && view.translationY == translationY &&
      view.scaleX == scaleX && view.scaleY == scaleY && view.alpha == alpha && radius == 0f

  private val roundedOutline = object : ViewOutlineProvider() {
    override fun getOutline(view: View, outline: Outline) {
      outline.setRoundRect(0, 0, view.width, view.height, radius)
    }
  }

  fun apply(style: AndroidBackTransitionStyle?, density: Double, fallbackOpacity: Float = 1f) {
    applyTransform(style?.scale, style?.translateX, style?.translateY, style?.opacity, density, fallbackOpacity)
    val maxRadius = minOf(view.width, view.height) * 0.5f
    val nextRadius = style?.cornerRadius?.times(density).finiteFloatOr(0f).coerceIn(0f, maxRadius)
    if (radius == nextRadius) return
    val hadRoundedOutline = radius > 0f
    radius = nextRadius
    if (nextRadius == 0f) {
      view.outlineProvider = originalOutline
      view.clipToOutline = clipToOutline
    } else if (hadRoundedOutline) {
      view.invalidateOutline()
    } else {
      view.outlineProvider = roundedOutline
      view.clipToOutline = true
    }
  }

  fun applyStackFrame(style: StackTransitionStyle?, density: Double) {
    applyTransform(style?.scale, style?.translateX, style?.translateY, style?.opacity, density)
    view.rotationY = rotationY + style?.rotationY.finiteFloatOr(0f)
    val dimOpacity = style?.dimOpacity.fraction()
    if (dimOpacity > 0f) {
      dim.alpha = (dimOpacity * 255).toInt()
      if (view.foreground !== dim) view.foreground = dim
    } else if (view.foreground === dim) {
      view.foreground = foreground
    }
    val left = style?.clipLeft.fraction()
    val right = style?.clipRight.fraction()
    val top = style?.clipTop.fraction()
    val bottom = style?.clipBottom.fraction()
    view.clipBounds = if (left + right + top + bottom == 0f) clip else Rect(
      (left * view.width).toInt(),
      (top * view.height).toInt(),
      ((1f - right) * view.width).toInt(),
      ((1f - bottom) * view.height).toInt(),
    )
  }

  private fun applyTransform(
    scaleFactor: Double?, x: Double?, y: Double?, opacity: Double?, density: Double, fallbackOpacity: Float = 1f,
  ) {
    val scale = scaleFactor.finiteFloatOr(1f)
    view.scaleX = scaleX * scale
    view.scaleY = scaleY * scale
    view.translationX = translationX + x?.times(density).finiteFloatOr(0f)
    view.translationY = translationY + y?.times(density).finiteFloatOr(0f)
    view.alpha = alpha * opacity.finiteFloatOr(fallbackOpacity).coerceIn(0f, 1f)
  }

  private fun Double?.fraction(): Float = finiteFloatOr(0f).coerceIn(0f, 1f)

  private fun Double?.finiteFloatOr(fallback: Float): Float {
    return this?.toFloat()?.takeIf { it.isFinite() } ?: fallback
  }
}
