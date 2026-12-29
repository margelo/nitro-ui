package com.margelo.nitro.renderer

class HybridView(override val nativeState: ViewState) :
  HybridContainerViewSpec(), NativeView, ViewOperations by nativeState {
  override val memorySize: Long
    get() = ViewMemory.VIEW

  init {
    nativeState.bind(this)
  }

  override fun setBackgroundGradient(gradient: LinearGradientOptions) {
    nativeState.setBackgroundGradient(gradient)
  }

  override fun setBoxShadows(shadows: Array<BoxShadowOptions>, renderEffectOnAndroid: Boolean?) {
    val container = nativeState.view as NitroViewGroup
    container.setBoxShadows(shadows, renderEffectOnAndroid == true)
  }

  companion object : HybridContainerViewSpec.Companion
}
