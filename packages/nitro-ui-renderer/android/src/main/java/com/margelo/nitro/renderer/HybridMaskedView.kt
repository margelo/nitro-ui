package com.margelo.nitro.renderer

class HybridMaskedView private constructor(override val nativeState: ViewState) :
  HybridMaskedViewSpec(), NativeView, ViewOperations by nativeState {
  init {
    nativeState.bind(this)
  }

  companion object : HybridMaskedViewSpec.Companion {
    override fun constructor(): HybridMaskedView {
      val view = MaskedViewGroup(AndroidHost.context)
      val state = ViewState(view)
      return HybridMaskedView(state)
    }
  }
}
