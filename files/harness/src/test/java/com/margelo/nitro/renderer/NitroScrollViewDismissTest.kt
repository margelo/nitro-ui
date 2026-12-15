package com.margelo.nitro.renderer

import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.ViewGroup
import android.widget.FrameLayout
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class NitroScrollViewDismissTest {
  private var slop = 0
  private var time = 0L

  private fun make(contentHeight: Int, clickable: Boolean = false): NitroScrollView {
    DismissRecorder.calls.clear()
    val ctx = RuntimeEnvironment.getApplication()
    slop = ViewConfiguration.get(ctx).scaledTouchSlop
    val container = FrameLayout(ctx)
    val scroll = NitroScrollView(ctx)
    scroll.keyboardDismissMode = KeyboardDismissMode.ON_DRAG
    val child = View(ctx)
    child.isClickable = clickable
    scroll.addView(child, ViewGroup.LayoutParams(300, contentHeight))
    container.addView(scroll, FrameLayout.LayoutParams(300, 500))
    container.measure(
      View.MeasureSpec.makeMeasureSpec(300, View.MeasureSpec.EXACTLY),
      View.MeasureSpec.makeMeasureSpec(500, View.MeasureSpec.EXACTLY),
    )
    container.layout(0, 0, 300, 500)
    return scroll
  }

  private fun send(view: View, action: Int, y: Float, x: Float = 150f) {
    time += 16
    val event = MotionEvent.obtain(0L, time, action, x, y, 0)
    view.dispatchTouchEvent(event)
    event.recycle()
  }

  private fun drag(view: View, vararg ys: Float) {
    send(view, MotionEvent.ACTION_DOWN, ys[0])
    for (y in ys.drop(1)) send(view, MotionEvent.ACTION_MOVE, y)
  }

  @Test
  fun scrollableDragOnPassiveContentDismissesOnce() {
    val scroll = make(2000)
    drag(scroll, 400f, 380f, 340f, 300f, 250f, 200f)
    send(scroll, MotionEvent.ACTION_UP, 200f)
    println("passive scrollY=${scroll.scrollY} calls=${DismissRecorder.calls}")
    assertTrue("content should scroll", scroll.scrollY > 0)
    assertEquals(listOf(KeyboardDismissMode.ON_DRAG), DismissRecorder.calls)
  }

  @Test
  fun scrollableDragOnClickableContentDismissesOnce() {
    val scroll = make(2000, clickable = true)
    drag(scroll, 400f, 380f, 340f, 300f, 250f, 200f)
    send(scroll, MotionEvent.ACTION_UP, 200f)
    println("clickable scrollY=${scroll.scrollY} calls=${DismissRecorder.calls}")
    assertTrue("content should scroll", scroll.scrollY > 0)
    assertEquals(listOf(KeyboardDismissMode.ON_DRAG), DismissRecorder.calls)
  }

  @Test
  fun eachNewTouchDismissesAgain() {
    val scroll = make(2000)
    drag(scroll, 400f, 350f, 300f)
    send(scroll, MotionEvent.ACTION_UP, 300f)
    drag(scroll, 400f, 350f, 300f)
    send(scroll, MotionEvent.ACTION_UP, 300f)
    assertEquals(2, DismissRecorder.calls.size)
  }

  @Test
  fun fittingContentDragPastSlopDismisses() {
    val scroll = make(100)
    val start = 400f
    drag(scroll, start, start - (slop + 4), start - (slop + 40), start - (slop + 80))
    send(scroll, MotionEvent.ACTION_UP, start - (slop + 80))
    println("fitting slop=$slop scrollY=${scroll.scrollY} calls=${DismissRecorder.calls}")
    assertEquals(0, scroll.scrollY)
    assertEquals(listOf(KeyboardDismissMode.ON_DRAG), DismissRecorder.calls)
  }

  @Test
  fun tapDoesNotDismiss() {
    val scroll = make(2000)
    drag(scroll, 400f, 400f - slop / 2)
    send(scroll, MotionEvent.ACTION_UP, 400f - slop / 2)
    assertEquals(emptyList<KeyboardDismissMode>(), DismissRecorder.calls)
  }

  @Test
  fun programmaticScrollDoesNotDismiss() {
    val scroll = make(2000)
    scroll.scrollTo(0, 200)
    assertEquals(200, scroll.scrollY)
    send(scroll, MotionEvent.ACTION_DOWN, 400f)
    send(scroll, MotionEvent.ACTION_UP, 400f)
    scroll.scrollTo(0, 300)
    assertEquals(300, scroll.scrollY)
    assertEquals(emptyList<KeyboardDismissMode>(), DismissRecorder.calls)
  }

  // Boundary: long content at the top, finger pulls downward past the slop. The content cannot scroll further up.
  @Test
  fun pullDownAtTopOfScrollableContentDismisses() {
    val scroll = make(2000, clickable = true)
    drag(scroll, 100f, 120f, 160f, 220f, 300f)
    send(scroll, MotionEvent.ACTION_UP, 300f)
    println("pullDownAtTop scrollY=${scroll.scrollY} calls=${DismissRecorder.calls}")
    assertEquals(0, scroll.scrollY)
    assertEquals(listOf(KeyboardDismissMode.ON_DRAG), DismissRecorder.calls)
  }
}
