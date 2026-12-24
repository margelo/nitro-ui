package com.margelo.nitro.renderer

import android.graphics.Color
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.GradientDrawable
import android.view.View
import kotlin.math.roundToInt

/**
 * The opaque colour under a blur source on screen. Every capture of `Blur.Background` starts from it: the blurred
 * copy is drawn over the screen, so a capture that is transparent where the background has no fill of its own would
 * leave the sharp original visible under it, and a translucent fill would count twice.
 *
 * The colour is the background colour of the source's parent, composited over the background colours of its
 * ancestors until the result is opaque, else over the window's background colour. Without any opaque colour on the
 * way it is 0, and the capture stays transparent.
 */
internal object BackdropUnderlay {
  /** Changes whenever a Nitro view's background colour changes, which can change an underlay. */
  var revision = 0
    private set

  fun backgroundChanged() {
    revision++
  }

  fun resolve(source: View): Int {
    var color = Color.TRANSPARENT
    var parent = source.parent
    while (parent is View) {
      color = over(color, backgroundColor(parent))
      if (Color.alpha(color) == 255) return color
      parent = parent.parent
    }
    color = over(color, (source.rootView.background as? ColorDrawable)?.color ?: Color.TRANSPARENT)
    return if (Color.alpha(color) == 255) color else Color.TRANSPARENT
  }

  private fun backgroundColor(view: View): Int = when (val background = view.background) {
    is ColorDrawable -> background.color
    // A Nitro view's background colour. A gradient has no single colour and counts as transparent.
    is GradientDrawable -> background.color?.defaultColor ?: Color.TRANSPARENT
    else -> Color.TRANSPARENT
  }

  /** `top` composited over `bottom`, both unpremultiplied. */
  private fun over(top: Int, bottom: Int): Int {
    val topAlpha = Color.alpha(top) / 255f
    if (topAlpha >= 1f) return top
    val bottomAlpha = Color.alpha(bottom) / 255f * (1f - topAlpha)
    val alpha = topAlpha + bottomAlpha
    if (alpha <= 0f) return Color.TRANSPARENT
    fun channel(upper: Int, lower: Int) = ((upper * topAlpha + lower * bottomAlpha) / alpha).roundToInt()
    return Color.argb(
      (alpha * 255f).roundToInt(),
      channel(Color.red(top), Color.red(bottom)),
      channel(Color.green(top), Color.green(bottom)),
      channel(Color.blue(top), Color.blue(bottom)),
    )
  }
}
