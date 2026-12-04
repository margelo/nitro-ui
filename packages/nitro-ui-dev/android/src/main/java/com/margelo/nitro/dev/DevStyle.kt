package com.margelo.nitro.dev

import android.content.Context
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.util.TypedValue
import android.widget.TextView
import kotlin.math.roundToInt

/** The dev UI's colors and text styles, for light and dark mode. */
internal class DevStyle(context: Context) {
  private val metrics = context.resources.displayMetrics
  val isDark =
    context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK == Configuration.UI_MODE_NIGHT_YES

  val pink = if (isDark) Color.rgb(255, 55, 95) else Color.rgb(255, 45, 85)
  val yellow = if (isDark) Color.rgb(255, 214, 0) else Color.rgb(255, 204, 0)
  val label = if (isDark) Color.WHITE else Color.BLACK
  val secondaryLabel = if (isDark) Color.argb(153, 235, 235, 245) else Color.argb(153, 60, 60, 67)
  val tertiaryLabel = if (isDark) Color.argb(76, 235, 235, 245) else Color.argb(76, 60, 60, 67)
  val separator = if (isDark) Color.argb(128, 84, 84, 88) else Color.argb(31, 60, 60, 67)
  val grouped = if (isDark) Color.rgb(28, 28, 30) else Color.rgb(242, 242, 247)
  val fill = if (isDark) Color.argb(61, 118, 118, 128) else Color.argb(31, 118, 118, 128)
  val background = if (isDark) Color.BLACK else Color.WHITE
  val green = if (isDark) Color.rgb(48, 209, 88) else Color.rgb(52, 199, 89)
  val groupedBackground = if (isDark) Color.BLACK else Color.rgb(242, 242, 247)
  val cell = if (isDark) Color.rgb(28, 28, 30) else Color.WHITE

  // The dev menu's own colors.
  val menuText = if (isDark) Color.rgb(230, 230, 230) else Color.rgb(46, 46, 46)
  val menuRow = if (isDark) Color.rgb(41, 41, 41) else Color.rgb(242, 242, 247)

  // Translucent fills for the round buttons and the cards.
  val glass = if (isDark) Color.argb(46, 255, 255, 255) else Color.argb(153, 255, 255, 255)
  val glassBorder = if (isDark) Color.argb(31, 255, 255, 255) else Color.argb(166, 255, 255, 255)

  fun dp(value: Float): Float = value * metrics.density

  fun px(value: Float): Int = dp(value).roundToInt()

  /** A half-dp line, or one pixel on low-density screens. */
  val hairline: Int get() = maxOf(1, px(0.5f))

  fun sp(value: Float): Float = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, value, metrics)

  fun text(view: TextView, size: Float, color: Int, medium: Boolean = false) {
    view.setTextSize(TypedValue.COMPLEX_UNIT_SP, size)
    view.setTextColor(color)
    view.typeface = if (medium) Typeface.create("sans-serif-medium", Typeface.NORMAL) else Typeface.DEFAULT
    view.includeFontPadding = false
  }

  fun monospace(size: Float): Paint {
    val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    paint.typeface = Typeface.MONOSPACE
    paint.textSize = sp(size)
    return paint
  }

  fun rounded(color: Int, radius: Float, border: Int? = null): GradientDrawable {
    val shape = GradientDrawable()
    shape.setColor(color)
    shape.cornerRadius = dp(radius)
    if (border != null) shape.setStroke(hairline, border)
    return shape
  }

  /** Darkens the accent for text in light mode. */
  fun textColor(accent: Int): Int {
    if (isDark) return accent
    return Color.argb(Color.alpha(accent), Color.red(accent) * 3 / 10, Color.green(accent) * 3 / 10, Color.blue(accent) * 3 / 10)
  }

  companion object {
    const val FOOTNOTE = 13f
    const val CAPTION = 12f
    const val SUBHEADLINE = 15f
    const val HEADLINE = 17f

    fun withAlpha(color: Int, alpha: Float): Int = Color.argb((Color.alpha(color) * alpha).roundToInt(), Color.red(color), Color.green(color), Color.blue(color))
  }
}
