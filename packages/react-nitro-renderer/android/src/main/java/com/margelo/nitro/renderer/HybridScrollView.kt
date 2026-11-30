package com.margelo.nitro.renderer

import android.view.View
import com.margelo.nitro.core.Callback

class HybridScrollView private constructor(override val nativeState: ViewState) :
  HybridScrollViewSpec(), NativeView, ViewOperations by nativeState {
  init {
    nativeState.bind(this)
  }

  override fun setOnScroll(callback: Callback<(ScrollEvent) -> Unit>?) {
    val listener = callback?.let {
      View.OnScrollChangeListener { _, x, y, _, _ ->
        it.reportScroll(x.toLong(), y.toLong(), nativeState.density)
      }
    }
    nativeState.view.setOnScrollChangeListener(listener)
  }

  override fun appendChild(child: HybridViewSpec) {
    require(child is HybridScrollViewContent) { "ScrollView only accepts ScrollViewContent." }
    nativeState.appendChild(child)
  }

  override fun insertBefore(child: HybridViewSpec, beforeChild: HybridViewSpec) {
    require(child is HybridScrollViewContent) { "ScrollView only accepts ScrollViewContent." }
    nativeState.insertBefore(child, beforeChild)
  }

  companion object : HybridScrollViewSpec.Companion {
    override fun constructor(): HybridScrollView {
      val view = NitroScrollView(AndroidHost.context)
      view.clipToPadding = false
      val state = ViewState(view)
      return HybridScrollView(state)
    }
  }
}
