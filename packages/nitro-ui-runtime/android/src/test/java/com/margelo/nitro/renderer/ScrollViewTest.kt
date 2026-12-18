package com.margelo.nitro.renderer

import android.os.Looper
import android.os.SystemClock
import android.view.MotionEvent
import android.view.ViewGroup
import android.widget.FrameLayout
import androidx.fragment.app.FragmentActivity
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.navigation.ShadowLayoutNode
import java.time.Duration
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.LooperMode

// The frames come from the test instead of the native layout engine.
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowLayoutNode::class])
@LooperMode(LooperMode.Mode.PAUSED)
class ScrollViewTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()
  private val root = FrameLayout(activity)
  private val viewport = 300.0
  private val drag = 200f
  private val offsets = mutableListOf<Point>()
  private lateinit var scrollView: HybridScrollView
  private lateinit var content: HybridScrollViewContent

  @Before fun attachHost() {
    activity.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    controller.setup()
    activity.setContentView(root)
    AndroidHost.attach(activity) {}
    RuntimeResources.setActive(true)
  }

  @After fun detachHost() {
    controller.pause()
    controller.stop()
    controller.destroy()
    AndroidHost.detach(activity, preserve = false)
    RuntimeResources.close()
  }

  private fun mount(contentWidth: Double, contentHeight: Double, contentX: Double = 0.0, contentY: Double = 0.0) {
    scrollView = HybridScrollView.constructor()
    content = HybridScrollViewContent.constructor()
    scrollView.appendChild(content)
    root.addView(scrollView.nativeState.view)
    content.setFrame(Frame(contentX, contentY, contentWidth, contentHeight))
    scrollView.setFrame(Frame(0.0, 0.0, viewport, viewport))
    val onScroll = Callback.native { event: ScrollEvent ->
      offsets += event.contentOffset
    }
    scrollView.setOnScroll(onScroll)
  }

  /** Drags a finger from the middle of the viewport by a distance in points. */
  private fun dragBy(x: Float, y: Float) {
    val view = scrollView.nativeState.view
    val density = scrollView.nativeState.density
    val start = (viewport / 2).toFloat()
    val down = SystemClock.uptimeMillis()
    val moves = 10
    // Rest the finger before lifting it, so the drag ends without a fling. No frames run here to finish one.
    val rests = 20
    val frame = 16L
    fun send(action: Int, step: Int) {
      val progress = minOf(step, moves).toFloat() / moves
      val pixelX = (start + x * progress) * density
      val pixelY = (start + y * progress) * density
      val event = MotionEvent.obtain(down, down + step * frame, action, pixelX, pixelY, 0)
      view.dispatchTouchEvent(event)
      event.recycle()
    }
    send(MotionEvent.ACTION_DOWN, 0)
    for (step in 1..moves + rests) send(MotionEvent.ACTION_MOVE, step)
    send(MotionEvent.ACTION_UP, moves + rests)
    val elapsed = Duration.ofMillis((moves + rests) * frame)
    shadowOf(Looper.getMainLooper()).idleFor(elapsed)
  }

  private fun lastOffset(): Point {
    assertTrue("Expected a scroll event, but onScroll was not called", offsets.isNotEmpty())
    return offsets.last()
  }

  private fun assertFollowsDrag(offset: Double) {
    // The first pixels of a drag go to the touch slop.
    assertTrue("Expected the content to follow the drag, but it moved $offset", offset > drag / 2 && offset <= drag)
  }

  @Test fun aSidewaysDragScrollsWideContent() {
    mount(contentWidth = 900.0, contentHeight = viewport)
    dragBy(-drag, 0f)
    val last = lastOffset()
    assertFollowsDrag(last.x)
    assertEquals(0.0, last.y, 0.0)
  }

  @Test fun aVerticalDragScrollsTallContent() {
    mount(contentWidth = viewport, contentHeight = 900.0)
    dragBy(0f, -drag)
    val last = lastOffset()
    assertEquals(0.0, last.x, 0.0)
    assertFollowsDrag(last.y)
  }

  @Test fun eachAxisKeepsItsOffsetWhileTheOtherScrolls() {
    mount(contentWidth = 900.0, contentHeight = 900.0)
    dragBy(-drag, 0f)
    val sideways = lastOffset()
    dragBy(0f, -drag)
    val both = lastOffset()
    assertEquals(sideways.x, both.x, 0.0)
    assertFollowsDrag(both.y)
    dragBy(drag, 0f)
    val back = lastOffset()
    assertTrue("Expected the content to scroll back sideways, but x is ${back.x}", back.x < sideways.x)
    assertEquals(both.y, back.y, 0.0)
  }

  @Test fun aSidewaysDragLeavesContentThatFitsInPlace() {
    mount(contentWidth = viewport, contentHeight = 900.0)
    dragBy(-drag, 0f)
    assertTrue("Expected no scroll events, but got $offsets", offsets.isEmpty())
  }

  /** Checks that the content sits at its frame and that both axes scroll exactly to its far edges. */
  private fun assertContentAt(x: Double, y: Double, width: Double, height: Double) {
    shadowOf(Looper.getMainLooper()).idle()
    val view = content.nativeState.view
    assertTrue("Expected the content to be laid out", !view.isLayoutRequested)
    val density = scrollView.nativeState.density.toDouble()
    assertEquals(x, view.left / density, 0.5)
    assertEquals(y, view.top / density, 0.5)

    val vertical = scrollView.nativeState.view as ViewGroup
    val horizontal = vertical.getChildAt(0)
    // Far past the end, but not so far that the scroll views' clamping overflows.
    vertical.scrollTo(0, 1_000_000)
    horizontal.scrollTo(1_000_000, 0)
    assertEquals(x + width - vertical.width / density, horizontal.scrollX / density, 0.5)
    assertEquals(y + height - vertical.height / density, vertical.scrollY / density, 0.5)
  }

  @Test fun contentAwayFromTheOriginKeepsItsFrameAndScrollsToItsEnd() {
    mount(contentWidth = 600.0, contentHeight = 600.0, contentX = 40.0, contentY = 128.0)
    assertContentAt(40.0, 128.0, 600.0, 600.0)
  }

  @Test fun contentMovedAwayFromTheOriginAndBackKeepsItsFrame() {
    mount(contentWidth = 600.0, contentHeight = 600.0)
    assertContentAt(0.0, 0.0, 600.0, 600.0)
    content.setFrame(Frame(40.0, 128.0, 600.0, 600.0))
    assertContentAt(40.0, 128.0, 600.0, 600.0)
    content.setFrame(Frame(0.0, 0.0, 600.0, 600.0))
    assertContentAt(0.0, 0.0, 600.0, 600.0)
  }

  @Test fun contentAtTheOriginStillScrollsToItsEnd() {
    mount(contentWidth = 600.0, contentHeight = 600.0)
    assertContentAt(0.0, 0.0, 600.0, 600.0)
  }
}
