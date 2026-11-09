package com.margelo.nitro.renderer

class HybridScrollView private constructor(override val nativeState: ViewState) :
  HybridScrollViewSpec(), NativeView, ViewOperations by nativeState {
  init {
    nativeState.bind(this)
  }

  override var followBottom: Boolean
    get() = false
    set(value) {
      if (value) {
        throw UnsupportedOperationException("followBottom is currently supported on iOS only.")
      }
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
