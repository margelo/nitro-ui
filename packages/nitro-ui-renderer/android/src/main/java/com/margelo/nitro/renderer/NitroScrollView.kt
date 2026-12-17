package com.margelo.nitro.renderer

import android.content.Context
import android.graphics.Canvas
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.ViewConfiguration
import android.widget.HorizontalScrollView
import android.widget.ScrollView
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import kotlin.math.abs

/**
 * Scrolls its content on both axes, like `UIScrollView`. `ScrollView` only scrolls vertically, so the content goes
 * into a `HorizontalScrollView`, this view's only direct child. A drag scrolls along one axis at a time.
 */
class NitroScrollView(context: Context) : ScrollView(context), GestureHost {
  override var observeTouch: ((MotionEvent) -> Unit)? = null

  /** Called with the content offset in pixels when either axis scrolls. */
  var onContentOffsetChange: ((x: Int, y: Int) -> Unit)? = null

  var dismissKeyboardOnDrag = false
    set(value) {
      field = value
      if (!value) keyboardDragPointer = MotionEvent.INVALID_POINTER_ID
    }

  private val touchSlop = ViewConfiguration.get(context).scaledTouchSlop
  private var keyboardDragPointer = MotionEvent.INVALID_POINTER_ID
  private var keyboardDragX = 0f
  private var keyboardDragY = 0f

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
    observeTouch?.invoke(event)
    val trackKeyboardDrag = dismissKeyboardOnDrag && trackKeyboardDrag(event)
    val handled = super.dispatchTouchEvent(event)
    // A short viewport may otherwise reject DOWN on blank space. Keep receiving that gesture
    // without intercepting touches sent to its children or changing how either axis scrolls.
    return handled || observeTouch != null || trackKeyboardDrag
  }

  private fun trackKeyboardDrag(event: MotionEvent): Boolean {
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        keyboardDragPointer = MotionEvent.INVALID_POINTER_ID
        if (ViewCompat.getRootWindowInsets(this)?.isVisible(WindowInsetsCompat.Type.ime()) == true) {
          keyboardDragPointer = event.getPointerId(0)
          keyboardDragX = event.x
          keyboardDragY = event.y
        }
      }
      MotionEvent.ACTION_MOVE -> {
        val index = event.findPointerIndex(keyboardDragPointer)
        if (index >= 0) {
          val dx = abs(event.getX(index) - keyboardDragX)
          val dy = abs(event.getY(index) - keyboardDragY)
          val drag = if (dy >= dx) dy > touchSlop else horizontal.scrolls && dx > touchSlop
          if (drag) {
            keyboardDragPointer = MotionEvent.INVALID_POINTER_ID
            ViewCompat.getWindowInsetsController(this)?.hide(WindowInsetsCompat.Type.ime())
          }
        }
      }
      MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL, MotionEvent.ACTION_POINTER_DOWN ->
        keyboardDragPointer = MotionEvent.INVALID_POINTER_ID
    }
    return keyboardDragPointer != MotionEvent.INVALID_POINTER_ID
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
