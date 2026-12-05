package com.margelo.nitro.renderer

class HybridScrollView private constructor(override val nativeState: ViewState) :
  HybridScrollViewSpec(), NativeView, ViewOperations by nativeState {
  init {
    nativeState.bind(this)
  }

  override var showsVerticalScrollIndicator: Boolean
    get() = nativeState.view.isVerticalScrollBarEnabled
    set(value) { nativeState.view.isVerticalScrollBarEnabled = value }

  override var showsHorizontalScrollIndicator: Boolean
    get() = nativeState.view.isHorizontalScrollBarEnabled
    set(value) { nativeState.view.isHorizontalScrollBarEnabled = value }

  // Android does not add system insets to a scroll view's content.
  override var contentInsetAdjustmentBehavior = ContentInsetAdjustmentBehavior.AUTOMATIC

  // iOS Specific
  override var alwaysBounceVertical = false
  override var alwaysBounceHorizontal = false

  override var isNestedScrollingEnabled: Boolean? = null
    set(value) {
      field = value
      nativeState.view.isNestedScrollingEnabled = value == true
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
      view.clipChildren = false
      view.clipToPadding = false
      val state = ViewState(view)
      return HybridScrollView(state)
    }
  }
}
