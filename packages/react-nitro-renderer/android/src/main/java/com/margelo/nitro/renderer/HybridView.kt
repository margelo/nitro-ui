package com.margelo.nitro.renderer

class HybridView(override val nativeState: ViewState) :
  HybridContainerViewSpec(), NativeView, ViewOperations by nativeState {
  init {
    nativeState.bind(this)
  }

  override fun setBackgroundGradient(gradient: LinearGradientOptions) {
    nativeState.setBackgroundGradient(gradient)
  }

  companion object : HybridContainerViewSpec.Companion
}
