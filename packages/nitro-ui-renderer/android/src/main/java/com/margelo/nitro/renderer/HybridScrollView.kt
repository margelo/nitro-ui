package com.margelo.nitro.renderer

import com.margelo.nitro.core.Callback
import kotlin.math.roundToInt

class HybridScrollView private constructor(
  private val scrollView: NitroScrollView,
  override val nativeState: ViewState,
) : HybridScrollViewSpec(), NativeView, ViewOperations by nativeState {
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

  override var isNestedScrollingEnabled: Boolean? = null
    set(value) {
      field = value
      nativeState.view.isNestedScrollingEnabled = value == true
    }

  override fun scrollTo(options: ScrollToOptions) {
    require(options.x?.isFinite() != false && options.y?.isFinite() != false) {
      "ScrollView offsets must be finite."
    }
    if (options.x == null && options.y == null) return
    val density = nativeState.density
    val x = options.x?.let { (it * density).roundToInt() }
    val y = options.y?.let { (it * density).roundToInt() }
    scrollView.scrollToOffset(x, y, options.animated == true)
  }

  override fun setOnScroll(callback: Callback<(ScrollEvent) -> Unit>?) {
    // The scroll view keeps its horizontal offset on an inner scroller, so it reports both axes itself.
    scrollView.onContentOffsetChange = callback?.let {
      { x: Int, y: Int -> it.reportScroll(x.toLong(), y.toLong(), nativeState.density) }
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
      view.clipChildren = false
      view.clipToPadding = false
      val state = ViewState(view)
      return HybridScrollView(view, state)
    }
  }
}
