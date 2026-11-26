package com.margelo.nitro.renderer

class HybridScrollView private constructor(
  private val scrollView: NitroScrollView,
  override val nativeState: ViewState,
) :
  HybridScrollViewSpec(), NativeView, ViewOperations by nativeState {
  init {
    nativeState.bind(this)
  }

  override var dismissKeyboardOnUnhandledTap: Boolean
    get() = scrollView.dismissKeyboardOnUnhandledTap
    set(value) {
      scrollView.dismissKeyboardOnUnhandledTap = value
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
      return HybridScrollView(view, state)
    }
  }
}
