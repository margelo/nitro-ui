package com.margelo.nitro.renderer

import android.animation.ArgbEvaluator
import kotlin.math.roundToInt

internal data class AnimationSnapshot(
  val alpha: Float,
  val x: Float,
  val y: Float,
  val z: Float,
  val scaleX: Float,
  val scaleY: Float,
  val rotation: Float,
  val frame: Frame,
  val backgroundColor: Double?,
  val borderColor: Double?,
  val borderWidth: Double?,
  val radius: Double,
) {
  /** The properties that differ between this snapshot and [end], as a mask of the constants below. */
  fun changes(end: AnimationSnapshot): Int {
    var properties = 0
    if (alpha != end.alpha) properties = properties or ALPHA
    if (x != end.x) properties = properties or X
    if (y != end.y) properties = properties or Y
    if (z != end.z) properties = properties or Z
    if (scaleX != end.scaleX) properties = properties or SCALE_X
    if (scaleY != end.scaleY) properties = properties or SCALE_Y
    if (rotation != end.rotation) properties = properties or ROTATION
    if (frame != end.frame) properties = properties or FRAME
    if (backgroundColor != end.backgroundColor) properties = properties or BACKGROUND
    if (borderColor != end.borderColor || borderWidth != end.borderWidth) properties = properties or BORDER
    if (radius != end.radius) properties = properties or RADIUS
    return properties
  }

  /**
   * Writes the [properties] this animation still owns. Other animations on the same view may be animating the rest,
   * and writing their values here would undo them every frame.
   */
  fun apply(state: ViewState, end: AnimationSnapshot, fraction: Float, properties: Int) {
    val view = state.view
    if (properties and ALPHA != 0) view.alpha = interpolate(alpha, end.alpha, fraction)
    if (properties and X != 0) view.translationX = interpolate(x, end.x, fraction)
    if (properties and Y != 0) view.translationY = interpolate(y, end.y, fraction)
    if (properties and Z != 0) view.translationZ = interpolate(z, end.z, fraction)
    if (properties and SCALE_X != 0) view.scaleX = interpolate(scaleX, end.scaleX, fraction)
    if (properties and SCALE_Y != 0) view.scaleY = interpolate(scaleY, end.scaleY, fraction)
    if (properties and ROTATION != 0) view.rotation = interpolate(rotation, end.rotation, fraction)
    if (properties and FRAME != 0) {
      val density = state.density
      val x = interpolate(frame.x, end.frame.x, fraction)
      val y = interpolate(frame.y, end.frame.y, fraction)
      val left = (x * density).roundToInt()
      val top = (y * density).roundToInt()
      val currentWidth = interpolate(frame.width, end.frame.width, fraction)
      val currentHeight = interpolate(frame.height, end.frame.height, fraction)
      val pixelWidth = (currentWidth * density).roundToInt()
      val pixelHeight = (currentHeight * density).roundToInt()
      val width = pixelWidth.coerceAtLeast(0)
      val height = pixelHeight.coerceAtLeast(0)
      view.layout(left, top, left + width, top + height)
    }
    if (properties and BACKGROUND != 0) {
      val background = when {
        fraction <= 0f && backgroundColor == null -> null
        fraction >= 1f && end.backgroundColor == null -> null
        else -> color(backgroundColor, end.backgroundColor, fraction)
      }
      state.applyAnimatedBackground(background)
    }
    if (properties and BORDER != 0) {
      val color = color(borderColor, end.borderColor, fraction)
      val width = interpolate(borderWidth ?: 0.0, end.borderWidth ?: 0.0, fraction)
      state.applyAnimatedBorder(color, width)
    }
    if (properties and RADIUS != 0) {
      val currentRadius = interpolate(radius, end.radius, fraction)
      state.applyAnimatedRadius(currentRadius)
    }
  }

  companion object {
    const val ALPHA = 1 shl 0
    const val X = 1 shl 1
    const val Y = 1 shl 2
    const val Z = 1 shl 3
    const val SCALE_X = 1 shl 4
    const val SCALE_Y = 1 shl 5
    const val ROTATION = 1 shl 6
    const val FRAME = 1 shl 7
    const val BACKGROUND = 1 shl 8
    const val BORDER = 1 shl 9
    const val RADIUS = 1 shl 10

    /** The number of property masks above. Property `1 shl i` is at index `i` in [ViewState.animationOwners]. */
    const val PROPERTY_COUNT = 11

    private val colorEvaluator = ArgbEvaluator()

    fun read(state: ViewState): AnimationSnapshot {
      val view = state.view
      return AnimationSnapshot(
        view.alpha,
        view.translationX,
        view.translationY,
        view.translationZ,
        view.scaleX,
        view.scaleY,
        view.rotation,
        state.layoutFrame,
        state.backgroundColor,
        state.borderColor,
        state.borderWidth,
        state.cornerRadius,
      )
    }

    private fun interpolate(start: Float, end: Float, fraction: Float) =
      start + (end - start) * fraction

    private fun interpolate(start: Double, end: Double, fraction: Float) =
      start + (end - start) * fraction

    private fun color(start: Double?, end: Double?, fraction: Float): Int {
      val first = ViewState.colorToArgb(start ?: 0.0)
      val last = ViewState.colorToArgb(end ?: 0.0)
      val progress = fraction.coerceIn(0f, 1f)
      return colorEvaluator.evaluate(progress, first, last) as Int
    }
  }
}
