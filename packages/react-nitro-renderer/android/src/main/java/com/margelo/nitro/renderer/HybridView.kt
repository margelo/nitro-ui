package com.margelo.nitro.renderer

class HybridView(override val nativeState: ViewState) :
  HybridViewSpec(), NativeView, ViewOperations by nativeState {
  init {
    nativeState.bind(this)
  }
}
