package com.margelo.nitro.renderer

import android.graphics.Color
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
    val pixels =
      android.util.TypedValue.applyDimension(android.util.TypedValue.COMPLEX_UNIT_SP, 17f, metrics)
    if (label.textSize == pixels) return
    label.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX, pixels)
    nativeState.yogaNode.markDirty()
  }

  override fun onActivityDetached() {}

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
