package com.margelo.nitro.renderer

import android.graphics.Color
import android.graphics.Typeface
import android.util.TypedValue
import android.widget.TextView

class HybridLabel
private constructor(private val label: TextView, override val nativeState: ViewState) :
  HybridLabelSpec(), NativeView, ViewOperations by nativeState, ActivityAttachment {
  init {
    nativeState.bind(this)
    AndroidHost.register(this)
  }

  override fun onActivityAttached(activity: androidx.fragment.app.FragmentActivity) {
    val metrics = label.resources.displayMetrics
    val size = fontSize.toFloat()
    val pixels = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, size, metrics)
    if (label.textSize == pixels) return
    label.setTextSize(TypedValue.COMPLEX_UNIT_PX, pixels)
    nativeState.yogaNode.markDirty()
  }

  override fun onActivityDetached() {}

  override var color: Double = 0x000000ff.toDouble()
    set(value) {
      val nativeColor = ViewState.colorToArgb(value)
      field = value
      label.setTextColor(nativeColor)
    }

  override var fontSize: Double = 17.0
    set(value) {
      require(value.isFinite() && value > 0) { "fontSize must be positive and finite." }
      field = value
      label.textSize = value.toFloat()
      nativeState.yogaNode.markDirty()
    }

  private var needsFontUpdate = false

  override var fontWeight: FontWeight = FontWeight.REGULAR
    set(value) {
      field = value
      needsFontUpdate = true
    }

  override fun afterUpdate() {
    nativeState.afterUpdate()
    if (needsFontUpdate) {
      applyFont()
      needsFontUpdate = false
      nativeState.yogaNode.markDirty()
    }
  }

  private fun applyFont() {
    if (fontWeight == FontWeight.REGULAR) {
      label.typeface = Typeface.DEFAULT
      return
    }
    check(android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.P) {
      "Non-regular system font weights require Android 9 or later."
    }
    val weight = when (fontWeight) {
      FontWeight.REGULAR -> 400
      FontWeight.MEDIUM -> 500
      FontWeight.SEMIBOLD -> 600
      FontWeight.BOLD -> 700
    }
    label.typeface = Typeface.create(Typeface.DEFAULT, weight, false)
  }

  override var text: String?
    get() = label.text?.toString()
    set(value) {
      if (label.text?.toString() == value) return
      label.text = value
      nativeState.yogaNode.markDirty()
    }

  companion object : HybridLabelSpec.Companion {
    override fun constructor(): HybridLabel {
      val label = TextView(AndroidHost.context)
      label.setTextColor(Color.BLACK)
      label.textSize = 17f
      label.includeFontPadding = false
      val node = measuredTextNode(label)
      val state = ViewState(label, node)
      return HybridLabel(label, state)
    }
  }
}
