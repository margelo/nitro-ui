package com.margelo.nitro.dev

import android.app.Activity
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.LinearLayout
import android.widget.PopupWindow
import android.widget.TextView
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

/** The error count at the bottom of the screen. */
internal object ErrorNotification {
  private var popup: PopupWindow? = null
  private var content: LinearLayout? = null
  private var onPress: (() -> Unit)? = null

  fun show(activity: Activity, errors: Int, warnings: Int, onPress: () -> Unit) {
    this.onPress = onPress
    val style = DevStyle(activity)
    val isNew = popup == null
    val content = content ?: LinearLayout(activity).also { content ->
      content.orientation = LinearLayout.HORIZONTAL
      content.gravity = Gravity.CENTER_VERTICAL
      content.setPadding(style.px(12f), 0, style.px(12f), 0)
      content.setOnClickListener { this.onPress?.invoke() }
      this.content = content
    }
    content.removeAllViews()
    if (errors > 0) content.addView(part(activity, style, errors, "Error", style.pink))
    if (warnings > 0) {
      val part = part(activity, style, warnings, "Warning", style.yellow)
      if (errors > 0) (part.layoutParams as LinearLayout.LayoutParams).marginStart = style.px(12f)
      content.addView(part)
    }
    content.contentDescription =
      "$errors ${if (errors == 1) "error" else "errors"}, $warnings ${if (warnings == 1) "warning" else "warnings"}"
    val height = style.px(36f)
    content.measure(View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED), View.MeasureSpec.makeMeasureSpec(height, View.MeasureSpec.EXACTLY))
    val decor = activity.window.decorView
    val insets = ViewCompat.getRootWindowInsets(decor)?.getInsets(WindowInsetsCompat.Type.systemBars())
    val offset = (insets?.bottom ?: 0) + style.px(12f)
    if (isNew) {
      val popup = PopupWindow(content, content.measuredWidth, height)
      // The popup draws its shadow from its own background.
      popup.setBackgroundDrawable(style.rounded(if (style.isDark) style.grouped else style.background, 18f, style.separator))
      popup.elevation = style.dp(2f)
      popup.animationStyle = android.R.style.Animation_Toast
      this.popup = popup
      popup.showAtLocation(decor, Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL, 0, offset)
    } else {
      popup?.update(0, offset, content.measuredWidth, height)
    }
  }

  fun hide() {
    popup?.dismiss()
    popup = null
    content = null
    onPress = null
  }

  private fun part(activity: Activity, style: DevStyle, count: Int, name: String, color: Int): View {
    val part = LinearLayout(activity)
    part.orientation = LinearLayout.HORIZONTAL
    part.gravity = Gravity.CENTER_VERTICAL
    val dot = View(activity)
    dot.background = style.rounded(color, 4f)
    part.addView(dot, LinearLayout.LayoutParams(style.px(8f), style.px(8f)))
    val label = TextView(activity)
    label.text = "$count $name${if (count == 1) "" else "s"}"
    style.text(label, 14f, style.label)
    val labelParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
    labelParams.marginStart = style.px(6f)
    part.addView(label, labelParams)
    val params = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
    part.layoutParams = params
    return part
  }
}
