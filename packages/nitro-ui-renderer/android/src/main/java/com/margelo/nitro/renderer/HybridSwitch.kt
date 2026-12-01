package com.margelo.nitro.renderer

import android.content.Context
import android.content.res.ColorStateList
import android.view.ContextThemeWrapper
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import com.google.android.material.materialswitch.MaterialSwitch
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.callOnUI

class HybridSwitch
private constructor(private val control: MaterialSwitch, override val nativeState: ViewState) :
  HybridSwitchSpec(), NativeView, ViewOperations by nativeState {
  private val listeners = mutableSetOf<Callback<(Boolean) -> Unit>>()
  private val defaultTrackTint = control.trackTintList
  private val defaultThumbTint = control.thumbTintList
  private var isApplyingValue = false

  init {
    nativeState.bind(this)
    control.setOnCheckedChangeListener { _, checked ->
      if (!isApplyingValue) {
        val current = listeners.toList()
        for (listener in current) listener.callOnUI(checked)
      }
    }
  }

  override var value: Boolean
    get() = control.isChecked
    set(value) {
      if (control.isChecked == value) return
      isApplyingValue = true
      try {
        control.isChecked = value
      } finally {
        isApplyingValue = false
      }
    }

  override var isEnabled: Boolean
    get() = control.isEnabled
    set(value) {
      control.isEnabled = value
      // A disabled view that is still clickable consumes touches; this lets them reach the parent.
      control.isClickable = value
    }

  override fun setOnTintColor(color: Double?) {
    control.trackTintList =
      if (color == null) defaultTrackTint
      else tint(defaultTrackTint, ViewState.colorToArgb(color), checkedOnly = true)
  }

  override fun setThumbColor(color: Double?) {
    control.thumbTintList =
      if (color == null) defaultThumbTint
      else tint(defaultThumbTint, ViewState.colorToArgb(color), checkedOnly = false)
  }

  override fun addOnValueChangeListener(listener: Callback<(Boolean) -> Unit>): ListenerSubscription {
    listeners.add(listener)
    val remove: Callback<() -> Unit> =
      Callback.native {
        listeners.remove(listener)
        Unit
      }
    return ListenerSubscription(remove)
  }

  companion object : HybridSwitchSpec.Companion {
    private val disabledCheckedSpec = intArrayOf(-android.R.attr.state_enabled, android.R.attr.state_checked)
    private val disabledSpec = intArrayOf(-android.R.attr.state_enabled)
    private val checkedSpec = intArrayOf(android.R.attr.state_checked)
    private val anySpec = intArrayOf()

    override fun constructor(): HybridSwitch {
      // MaterialSwitch requires a Material 3 theme, which the host app may not use.
      val theme = com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar
      val context = ContextThemeWrapper(AndroidHost.context, theme)
      val control = MaterialSwitch(context)
      val container = SwitchContainer(context)
      val params = FrameLayout.LayoutParams(
        ViewGroup.LayoutParams.WRAP_CONTENT,
        ViewGroup.LayoutParams.WRAP_CONTENT,
        Gravity.START or Gravity.CENTER_VERTICAL,
      )
      container.addView(control, params)
      val state = ViewState(container, measure(control))
      return HybridSwitch(control, state)
    }

    private fun measure(control: MaterialSwitch) =
      LayoutNode.Measure { width, widthMode, height, heightMode ->
        val unspecified = View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED)
        control.measure(unspecified, unspecified)
        val density = control.resources.displayMetrics.density
        val measuredWidth = if (widthMode == EXACTLY) width else control.measuredWidth / density
        val measuredHeight = if (heightMode == EXACTLY) height else control.measuredHeight / density
        val widthBits = measuredWidth.toRawBits().toLong()
        val heightBits = measuredHeight.toRawBits().toLong() and 0xffffffffL
        (widthBits shl 32) or heightBits
      }

    // Layout measure mode 1 is exactly. The switch cannot shrink, so an at-most limit keeps its natural size.
    private const val EXACTLY = 1

    /** Replaces the enabled colors and keeps the platform's disabled colors. */
    private fun tint(base: ColorStateList?, color: Int, checkedOnly: Boolean): ColorStateList {
      // Query with the drawable states the switch itself reports, so each color resolves as the
      // platform would resolve it. A disabled view reports no state_enabled.
      fun baseColor(vararg drawableState: Int) = base?.getColorForState(drawableState, base.defaultColor) ?: color
      val enabled = android.R.attr.state_enabled
      val checked = android.R.attr.state_checked
      val states = arrayOf(disabledCheckedSpec, disabledSpec, checkedSpec, anySpec)
      val colors = intArrayOf(
        baseColor(checked),
        baseColor(),
        color,
        if (checkedOnly) baseColor(enabled) else color,
      )
      return ColorStateList(states, colors)
    }
  }
}

/** Places the switch at the leading edge, vertically centered. Without user interaction, touches pass through. */
private class SwitchContainer(context: Context) : FrameLayout(context), GestureHost {
  override var observeTouch: ((MotionEvent) -> Unit)? = null

  override fun dispatchTouchEvent(event: MotionEvent): Boolean {
    if (!isEnabled) return false
    observeTouch?.invoke(event)
    val handled = super.dispatchTouchEvent(event)
    return handled || observeTouch != null
  }
}
