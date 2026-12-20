package com.margelo.nitro.renderer

import android.os.Looper
import android.os.SystemClock
import android.view.MotionEvent
import android.widget.FrameLayout
import androidx.core.view.ViewCompat
import androidx.fragment.app.FragmentActivity
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.navigation.ShadowLayoutNode
import java.time.Duration
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.LooperMode

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowLayoutNode::class])
@LooperMode(LooperMode.Mode.PAUSED)
class ScrollViewRefreshTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()
  private val root = FrameLayout(activity)
  private val viewport = 300.0
  private val offsets = mutableListOf<Point>()
  private var refreshes = 0
  private lateinit var scrollView: HybridScrollView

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

  private fun onRefresh(): Callback<() -> Unit> = Callback.native { refreshes += 1 }

  private fun mount(contentHeight: Double) {
    scrollView = HybridScrollView.constructor()
    val content = HybridScrollViewContent.constructor()
    scrollView.appendChild(content)
    root.addView(scrollView.nativeState.view)
    content.setFrame(Frame(0.0, 0.0, viewport, contentHeight))
    scrollView.setFrame(Frame(0.0, 0.0, viewport, viewport))
    scrollView.setOnScroll(Callback.native { event: ScrollEvent -> offsets += event.contentOffset })
  }

  private val shell: SwipeRefreshLayout get() = scrollView.nativeState.view as SwipeRefreshLayout

  private fun idle(ms: Long) = shadowOf(Looper.getMainLooper()).idleFor(Duration.ofMillis(ms))

  /** Drags vertically by [dy] points from [fromY], resting before release so no fling starts. */
  private fun drag(fromY: Double, dy: Float) {
    val view = scrollView.nativeState.view
    val density = scrollView.nativeState.density
    val x = (viewport / 2).toFloat() * density
    val down = SystemClock.uptimeMillis()
    val moves = 10
    val rests = 20
    val frame = 16L
    fun send(action: Int, step: Int) {
      val progress = minOf(step, moves).toFloat() / moves
      val y = (fromY.toFloat() + dy * progress) * density
      val event = MotionEvent.obtain(down, down + step * frame, action, x, y, 0)
      view.dispatchTouchEvent(event)
      event.recycle()
    }
    send(MotionEvent.ACTION_DOWN, 0)
    for (step in 1..moves + rests) send(MotionEvent.ACTION_MOVE, step)
    send(MotionEvent.ACTION_UP, moves + rests)
    idle((moves + rests) * frame)
  }

  private fun lastY(): Double = offsets.lastOrNull()?.y ?: 0.0

  @Test fun aPullFromTheTopRunsOnRefreshOnce() {
    mount(900.0)
    scrollView.setRefreshControl(onRefresh(), false, 0.0, null)
    drag(50.0, 200f)
    idle(1500)
    assertEquals("onRefresh calls after a pull (shell.isRefreshing=${shell.isRefreshing}, y=${lastY()})", 1, refreshes)
    assertEquals("A pull at the top must not scroll the content", 0.0, lastY(), 0.0)
  }

  @Test fun aPullOnContentThatFitsRunsOnRefresh() {
    mount(100.0)
    scrollView.setRefreshControl(onRefresh(), false, 0.0, null)
    drag(50.0, 200f)
    idle(1500)
    assertEquals("onRefresh calls on short content (isRefreshing=${shell.isRefreshing})", 1, refreshes)
  }

  @Test fun aPullWithoutRefreshControlDoesNothing() {
    mount(900.0)
    drag(50.0, 200f)
    idle(1500)
    assertEquals(0, refreshes)
    assertFalse("Expected no indicator without a refresh control", shell.isRefreshing)
  }

  @Test fun aPullAfterClearingDoesNothing() {
    mount(900.0)
    scrollView.setRefreshControl(onRefresh(), false, 0.0, null)
    scrollView.clearRefreshControl()
    drag(50.0, 200f)
    idle(1500)
    assertEquals(0, refreshes)
    assertFalse("Expected no indicator after clearing", shell.isRefreshing)
  }

  @Test fun aVerticalDragStillScrollsWithRefreshControl() {
    mount(900.0)
    scrollView.setRefreshControl(onRefresh(), false, 0.0, null)
    drag(250.0, -200f)
    val y = lastY()
    assertTrue("Expected the content to follow an upward drag, but y=$y", y > 100 && y <= 200)
    assertEquals(0, refreshes)
  }

  @Test fun aDownDragWhileScrolledScrollsBackInsteadOfRefreshing() {
    mount(900.0)
    scrollView.setRefreshControl(onRefresh(), false, 0.0, null)
    drag(250.0, -200f)
    val scrolled = lastY()
    assertTrue("Expected an initial scroll, but y=$scrolled", scrolled > 100)
    drag(50.0, 80f)
    idle(1500)
    assertEquals("onRefresh while not at top (isRefreshing=${shell.isRefreshing})", 0, refreshes)
    assertTrue("Expected the content to scroll back, y was $scrolled now ${lastY()}", lastY() < scrolled)
  }

  @Test fun refreshingFromCodeShowsTheIndicatorWithoutCallingOnRefresh() {
    mount(900.0)
    val callback = onRefresh()
    scrollView.setRefreshControl(callback, true, 0.0, null)
    idle(500)
    assertTrue("Expected indicator while refreshing=true", shell.isRefreshing)
    assertEquals(0, refreshes)
    scrollView.setRefreshControl(callback, false, 0.0, null)
    idle(500)
    assertFalse("Expected indicator hidden after refreshing=false", shell.isRefreshing)
    scrollView.setRefreshControl(callback, true, 0.0, null)
    scrollView.clearRefreshControl()
    assertFalse("Expected clear to stop refreshing", shell.isRefreshing)
  }

  @Test fun theHostDoesNotReportNestedScrollingWhenItIsDisabled() {
    mount(900.0)
    scrollView.isNestedScrollingEnabled = false
    val host = scrollView.nativeState.view
    assertFalse(
      "Host view ${host.javaClass.simpleName} reports nested scrolling enabled though isNestedScrollingEnabled=false",
      ViewCompat.isNestedScrollingEnabled(host),
    )
  }
}
