package com.margelo.nitro.dev

import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.ColorDrawable
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.animation.AccelerateInterpolator
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.PopupWindow
import android.widget.TextView
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.dynamicanimation.animation.DynamicAnimation
import androidx.dynamicanimation.animation.SpringAnimation
import androidx.dynamicanimation.animation.SpringForce
import androidx.fragment.app.FragmentActivity
import com.margelo.nitro.renderer.ActivityAttachment
import com.margelo.nitro.renderer.AndroidHost

/** A pink pill that slides in below the status bar. */
internal object Toast : ActivityAttachment {
  private class Content(val message: String, val symbol: String, var onPress: (() -> Unit)?)

  private var content: Content? = null
  private var popup: PopupWindow? = null
  private var pill: View? = null
  private var entrance: SpringAnimation? = null

  fun show(message: String, symbol: String, onPress: (() -> Unit)?) {
    if (Launcher.isVisible) return
    val shown = content
    if (shown != null && shown.message == message && shown.symbol == symbol) {
      shown.onPress = onPress
      return
    }
    remove()
    content = Content(message, symbol, onPress)
    present()
  }

  fun hide() {
    val pill = pill ?: return remove()
    if (content == null) return
    content = null
    entrance?.cancel()
    val popup = popup
    pill.animate()
      .translationY(-pill.bottom.toFloat())
      .setDuration(250)
      .setInterpolator(AccelerateInterpolator())
      .withEndAction { if (this.popup === popup) remove() }
      .start()
  }

  private fun present() {
    val content = checkNotNull(content)
    // The pill closes with the Activity and opens again in the recreated one.
    AndroidHost.register(this)
    val activity = AndroidHost.activity
    val style = DevStyle(activity)
    val decor = activity.window.decorView
    val insets = ViewCompat.getRootWindowInsets(decor)?.getInsets(WindowInsetsCompat.Type.systemBars())
    val top = (insets?.top ?: 0) + style.px(8f)
    val height = style.px(36f)

    val pill = LinearLayout(activity)
    pill.orientation = LinearLayout.HORIZONTAL
    pill.gravity = Gravity.CENTER_VERTICAL
    pill.background = style.rounded(DevStyle.withAlpha(style.pink, 0.85f), 18f)
    pill.setPadding(style.px(14f), 0, style.px(16f), 0)
    pill.contentDescription = content.message
    pill.setOnClickListener { this.content?.onPress?.invoke() }
    val icon = ImageView(activity)
    icon.setImageDrawable(DevIcon.forSymbol(content.symbol).drawable(style.px(16f), Color.WHITE))
    pill.addView(icon, LinearLayout.LayoutParams(style.px(16f), style.px(16f)))
    val label = TextView(activity)
    label.text = content.message
    label.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
    label.setTextColor(Color.WHITE)
    label.typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
    label.includeFontPadding = false
    label.isSingleLine = true
    val labelParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
    labelParams.marginStart = style.px(6f)
    pill.addView(label, labelParams)

    // The window reaches the top of the screen, so the pill can slide in from above it.
    val frame = FrameLayout(activity)
    frame.addView(pill, FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, height, Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL))
    val maxWidth = decor.width - style.px(32f)
    pill.measure(View.MeasureSpec.makeMeasureSpec(maxWidth, View.MeasureSpec.AT_MOST), View.MeasureSpec.makeMeasureSpec(height, View.MeasureSpec.EXACTLY))
    val popup = PopupWindow(frame, pill.measuredWidth, top + height)
    popup.setBackgroundDrawable(ColorDrawable(Color.TRANSPARENT))
    popup.isClippingEnabled = false
    popup.animationStyle = 0
    pill.translationY = -(top + height).toFloat()
    popup.showAtLocation(decor, Gravity.TOP or Gravity.CENTER_HORIZONTAL, 0, 0)
    this.popup = popup
    this.pill = pill
    val entrance = SpringAnimation(pill, DynamicAnimation.TRANSLATION_Y, 0f)
    entrance.spring.dampingRatio = 0.75f
    entrance.spring.stiffness = SpringForce.STIFFNESS_LOW
    this.entrance = entrance
    entrance.start()
  }

  private fun dismissWindow() {
    entrance?.cancel()
    entrance = null
    pill?.animate()?.cancel()
    popup?.dismiss()
    popup = null
    pill = null
  }

  private fun remove() {
    dismissWindow()
    content = null
  }

  override fun onActivityAttached(activity: FragmentActivity) {
    if (content != null) present()
  }

  override fun onActivityDetached() = dismissWindow()
}
