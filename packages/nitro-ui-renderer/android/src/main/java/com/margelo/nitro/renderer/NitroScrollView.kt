package com.margelo.nitro.renderer

import android.content.Context
import android.graphics.Canvas
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.widget.HorizontalScrollView
import android.widget.OverScroller
import android.widget.ScrollView
import kotlin.math.abs

/**
 * Scrolls its content on both axes, like `UIScrollView`. `ScrollView` only scrolls vertically, so the content goes
 * into a `HorizontalScrollView`, this view's only direct child. A drag scrolls along one axis at a time.
 */
class NitroScrollView(context: Context) : ScrollView(context), GestureHost {
  private data class ScrollRequest(val x: Int?, val y: Int?, val animated: Boolean)

  override var observeTouch: ((MotionEvent) -> Unit)? = null
  private var programmaticScroller: OverScroller? = null
  private var pendingScroll: ScrollRequest? = null
  private var applyingScrollOffset = false

  /** Called with the content offset in pixels when either axis scrolls. */
  var onContentOffsetChange: ((x: Int, y: Int) -> Unit)? = null

  private val horizontal = HorizontalScroller(context)
  private var downX = 0f
  private var downY = 0f

  init {
    horizontal.clipChildren = false
    horizontal.clipToPadding = false
    // This view draws the horizontal indicator, so it stays at the bottom of the viewport instead of the content.
    horizontal.isHorizontalScrollBarEnabled = false
    super.addView(horizontal, -1, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT))
  }

  override fun addView(child: View) = horizontal.addView(child)

  override fun addView(child: View, index: Int) = horizontal.addView(child, index)

  override fun addView(child: View, params: ViewGroup.LayoutParams) = horizontal.addView(child, params)

  override fun addView(child: View, index: Int, params: ViewGroup.LayoutParams) =
    horizontal.addView(child, index, params)

  override fun removeView(view: View) {
    if (view.parent === horizontal) horizontal.removeView(view) else super.removeView(view)
  }

  override fun dispatchTouchEvent(event: MotionEvent): Boolean {
    if (!isEnabled) return false
    if (event.actionMasked == MotionEvent.ACTION_DOWN) {
      pendingScroll = null
      programmaticScroller?.forceFinished(true)
    }
    observeTouch?.invoke(event)
    val handled = super.dispatchTouchEvent(event)
    return handled || observeTouch != null
  }

  fun scrollToOffset(x: Int?, y: Int?, animated: Boolean) {
    val content = horizontal.getChildAt(0)
    if (content == null || !content.isLaidOut || width == 0 || height == 0 ||
        horizontal.width == 0 || horizontal.height < content.height) {
      pendingScroll = ScrollRequest(x, y, animated)
      return
    }
    pendingScroll = null
    val maxX = (content.width - horizontal.width + horizontal.paddingLeft + horizontal.paddingRight).coerceAtLeast(0)
    val maxY = (horizontal.height - height + paddingTop + paddingBottom).coerceAtLeast(0)
    val startX = horizontal.scrollX
    val startY = scrollY
    val targetX = x?.coerceIn(0, maxX) ?: startX
    val targetY = y?.coerceIn(0, maxY) ?: startY
    programmaticScroller?.forceFinished(true)
    stopNativeFlings()
    if (targetX == startX && targetY == startY) return
    if (!animated) {
      applyScrollOffset(targetX, targetY)
      return
    }
    // Both native scrollers follow the same animation so a newer command can interrupt both axes.
    val scroller = programmaticScroller ?: OverScroller(context).also { programmaticScroller = it }
    scroller.startScroll(startX, startY, targetX - startX, targetY - startY)
    postInvalidateOnAnimation()
  }

  private fun stopNativeFlings() {
    // Let each zero-velocity fling finish at its current position before writing the new offset.
    fling(0)
    super.computeScroll()
    horizontal.fling(0)
    horizontal.computeScroll()
  }

  private fun applyScrollOffset(x: Int, y: Int) {
    val previousX = horizontal.scrollX
    val previousY = scrollY
    applyingScrollOffset = true
    try {
      horizontal.scrollTo(x, 0)
      scrollTo(0, y)
    } finally {
      applyingScrollOffset = false
    }
    if (previousX != horizontal.scrollX || previousY != scrollY) reportContentOffset()
  }

  override fun onLayout(changed: Boolean, l: Int, t: Int, r: Int, b: Int) {
    super.onLayout(changed, l, t, r, b)
    val request = pendingScroll ?: return
    scrollToOffset(request.x, request.y, request.animated)
  }

  override fun computeScroll() {
    val scroller = programmaticScroller
    if (scroller != null && scroller.computeScrollOffset()) {
      applyScrollOffset(scroller.currX, scroller.currY)
      postInvalidateOnAnimation()
    } else {
      super.computeScroll()
    }
  }

  override fun onDetachedFromWindow() {
    pendingScroll = null
    programmaticScroller?.forceFinished(true)
    super.onDetachedFromWindow()
  }

  override fun onInterceptTouchEvent(event: MotionEvent): Boolean {
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        downX = event.x
        downY = event.y
      }
      // ScrollView takes any drag past the touch slop vertically. Leave mostly sideways drags to the content scroller.
      MotionEvent.ACTION_MOVE ->
        if (horizontal.scrolls && abs(event.x - downX) > abs(event.y - downY)) return false
    }
    return super.onInterceptTouchEvent(event)
  }

  override fun computeHorizontalScrollRange() = horizontal.horizontalRange()

  override fun computeHorizontalScrollOffset() = horizontal.horizontalOffset()

  override fun computeHorizontalScrollExtent() = horizontal.horizontalExtent()

  override fun onScrollChanged(left: Int, top: Int, oldLeft: Int, oldTop: Int) {
    super.onScrollChanged(left, top, oldLeft, oldTop)
    reportContentOffset()
  }

  internal fun horizontalOffsetChanged() {
    awakenScrollBars()
    reportContentOffset()
  }

  // The horizontal offset lives on the content scroller, the vertical one on this view.
  private fun reportContentOffset() {
    if (applyingScrollOffset) return
    onContentOffsetChange?.invoke(horizontal.scrollX, scrollY)
  }

  // clipChildren only clips each child to its own bounds, so clip the content at this view's edge.
  // The canvas is in scrolled content coordinates here.
  override fun dispatchDraw(canvas: Canvas) {
    if ((tag as? ViewState)?.clipsContent != true) {
      super.dispatchDraw(canvas)
      return
    }
    val save = canvas.save()
    canvas.clipRect(scrollX, scrollY, scrollX + width, scrollY + height)
    super.dispatchDraw(canvas)
    canvas.restoreToCount(save)
  }
}

private class HorizontalScroller(context: Context) : HorizontalScrollView(context) {
  /** Whether the content is wider than the viewport, or is scrolled. */
  val scrolls: Boolean
    get() = canScrollHorizontally(1) || canScrollHorizontally(-1)

  // HorizontalScrollView takes sideways drags even when the content fits, which would block vertical scrolling and
  // sideways gestures in the content.
  override fun onInterceptTouchEvent(event: MotionEvent) = scrolls && super.onInterceptTouchEvent(event)

  override fun onTouchEvent(event: MotionEvent) = scrolls && super.onTouchEvent(event)

  override fun onScrollChanged(left: Int, top: Int, oldLeft: Int, oldTop: Int) {
    super.onScrollChanged(left, top, oldLeft, oldTop)
    (parent as? NitroScrollView)?.horizontalOffsetChanged()
  }

  fun horizontalRange() = computeHorizontalScrollRange()

  fun horizontalOffset() = computeHorizontalScrollOffset()

  fun horizontalExtent() = computeHorizontalScrollExtent()
}
