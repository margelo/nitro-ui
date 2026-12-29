package com.margelo.nitro.renderer

class HybridScrollViewContent private constructor(override val nativeState: ViewState) :
  HybridScrollViewContentSpec(), NativeView, ViewOperations by nativeState {
  override val memorySize: Long
    get() = ViewMemory.VIEW

  init {
    nativeState.bind(this)
  }

  companion object : HybridScrollViewContentSpec.Companion {
    override fun constructor(): HybridScrollViewContent {
      val view = NitroViewGroup(AndroidHost.context)
      val state = ViewState(view)
      return HybridScrollViewContent(state)
    }
  }
}
