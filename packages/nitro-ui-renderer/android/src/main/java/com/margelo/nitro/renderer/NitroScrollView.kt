package com.margelo.nitro.renderer

import android.content.Context
import android.graphics.Canvas
import android.view.MotionEvent
import android.widget.OverScroller
import android.widget.ScrollView

class NitroScrollView(context: Context) : ScrollView(context), GestureHost {
  override var observeTouch: ((MotionEvent) -> Unit)? = null
  private var programmaticScroller: OverScroller? = null

  override fun dispatchTouchEvent(event: MotionEvent): Boolean {
    if (!isEnabled) return false
    if (event.actionMasked == MotionEvent.ACTION_DOWN) programmaticScroller?.forceFinished(true)
    observeTouch?.invoke(event)
    val handled = super.dispatchTouchEvent(event)
    return handled || observeTouch != null
  }

  fun scrollToOffset(x: Int?, y: Int?, animated: Boolean) {
    val content = getChildAt(0) ?: return
    val maxX = (content.width - width + paddingLeft + paddingRight).coerceAtLeast(0)
    val maxY = (content.height - height + paddingTop + paddingBottom).coerceAtLeast(0)
    val targetX = x?.coerceIn(0, maxX) ?: scrollX
    val targetY = y?.coerceIn(0, maxY) ?: scrollY
    programmaticScroller?.forceFinished(true)
    if (!animated || (targetX == scrollX && targetY == scrollY)) {
      scrollTo(targetX, targetY)
      return
    }
    // Framework ScrollView's smooth scrolling only animates the vertical axis.
    val scroller = programmaticScroller ?: OverScroller(context).also { programmaticScroller = it }
    scroller.startScroll(scrollX, scrollY, targetX - scrollX, targetY - scrollY)
    postInvalidateOnAnimation()
  }

  override fun computeScroll() {
    val scroller = programmaticScroller
    if (scroller != null && scroller.computeScrollOffset()) {
      scrollTo(scroller.currX, scroller.currY)
      postInvalidateOnAnimation()
    } else {
      super.computeScroll()
    }
  }

  override fun onDetachedFromWindow() {
    programmaticScroller?.forceFinished(true)
    super.onDetachedFromWindow()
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
