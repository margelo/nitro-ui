package com.margelo.nitro.renderer

import android.graphics.Color
import android.view.ViewGroup
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.callSync
import kotlin.math.roundToInt

class HybridScrollView private constructor(
  private val shell: NitroScrollShell,
  override val nativeState: ViewState,
) : HybridScrollViewSpec(), NativeView, ViewOperations by nativeState {
  private val scrollView: NitroScrollView = shell.scroller
  private var refreshOffset: Int? = null

  init {
    nativeState.bind(this)
    // The scroller reads its clipping from the state of the view that owns it.
    scrollView.tag = nativeState
  }

  override var showsVerticalScrollIndicator: Boolean
    get() = scrollView.isVerticalScrollBarEnabled
    set(value) { scrollView.isVerticalScrollBarEnabled = value }

  override var showsHorizontalScrollIndicator: Boolean
    get() = scrollView.isHorizontalScrollBarEnabled
    set(value) { scrollView.isHorizontalScrollBarEnabled = value }

  // Android does not add system insets to a scroll view's content.
  override var contentInsetAdjustmentBehavior = ContentInsetAdjustmentBehavior.AUTOMATIC

  override var isNestedScrollingEnabled: Boolean? = null
    set(value) {
      field = value
      scrollView.isNestedScrollingEnabled = value == true
    }

  override val panGestureRecognizer: HybridGestureRecognizerSpec
    get() = scrollView.scrollPan

  override fun setOnScroll(callback: Callback<(ScrollEvent) -> Unit>?) {
    // The scroll view keeps its horizontal offset on an inner scroller, so it reports both axes itself.
    scrollView.onContentOffsetChange = callback?.let {
      { x: Int, y: Int -> it.reportScroll(x.toLong(), y.toLong(), nativeState.density) }
    }
  }

  override fun setRefreshControl(onRefresh: Callback<() -> Unit>, refreshing: Boolean, offset: Double, tint: Double?) {
    require(offset.isFinite()) { "ScrollView refresh indicator offset must be finite." }
    shell.hasRefreshControl = true
    shell.setOnRefreshListener { onRefresh.callSync() }
    val density = nativeState.density
    val top = (offset * density).roundToInt()
    if (refreshOffset != top) {
      val diameter = shell.progressCircleDiameter
      val target = (64 * density).roundToInt()
      shell.setProgressViewOffset(false, top - diameter, top + target - diameter)
      refreshOffset = top
    }
    val indicatorColor = tint?.let(ViewState::colorToArgb) ?: Color.BLACK
    shell.setColorSchemeColors(indicatorColor)
    if (shell.isRefreshing != refreshing) shell.isRefreshing = refreshing
  }

  override fun clearRefreshControl() {
    shell.hasRefreshControl = false
    shell.setOnRefreshListener(null)
    shell.isRefreshing = false
    refreshOffset = null
  }

  // The scroller is the shell's only child, so the content goes into the scroller.
  override fun appendChild(child: HybridViewSpec) {
    require(child is HybridScrollViewContent) { "ScrollView only accepts ScrollViewContent." }
    val state = ViewState.of(child)
    (state.view.parent as? ViewGroup)?.removeView(state.view)
    scrollView.addView(state.view)
    state.parentReference = this
  }

  override fun insertBefore(child: HybridViewSpec, beforeChild: HybridViewSpec) {
    require(child is HybridScrollViewContent) { "ScrollView only accepts ScrollViewContent." }
    if (child === beforeChild) return
    val state = ViewState.of(child)
    val before = ViewState.of(beforeChild)
    (state.view.parent as? ViewGroup)?.removeView(state.view)
    scrollView.addView(state.view, scrollView.indexOfChild(before.view))
    state.parentReference = this
  }

  override fun removeChild(child: HybridViewSpec) {
    val state = ViewState.of(child)
    require(state.parentReference === this) { "Cannot remove a view from another parent." }
    scrollView.removeView(state.view)
    state.parentReference = null
  }

  companion object : HybridScrollViewSpec.Companion {
    override fun constructor(): HybridScrollView {
      val view = NitroScrollView(AndroidHost.context)
      view.clipChildren = false
      view.clipToPadding = false
      val shell = NitroScrollShell(AndroidHost.context, view)
      val state = ViewState(shell)
      return HybridScrollView(shell, state)
    }
  }
}
