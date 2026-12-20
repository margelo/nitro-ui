package com.margelo.nitro.renderer

import android.os.Looper
import android.os.SystemClock
import android.view.MotionEvent
import android.view.View
import android.widget.FrameLayout
import androidx.fragment.app.FragmentActivity
import com.google.android.material.bottomsheet.BottomSheetBehavior
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.navigation.ShadowLayoutNode
import java.time.Duration
import org.junit.After
import org.junit.Assert.assertNull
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
class ScrollViewSheetChildTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()
  private val root = FrameLayout(activity)
  private val viewport = 300.0
  private val offsets = mutableListOf<Point>()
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

  private fun mount() {
    scrollView = HybridScrollView.constructor()
    val content = HybridScrollViewContent.constructor()
    scrollView.appendChild(content)
    root.addView(scrollView.nativeState.view)
    content.setFrame(Frame(0.0, 0.0, viewport, 900.0))
    scrollView.setFrame(Frame(0.0, 0.0, viewport, viewport))
    scrollView.setOnScroll(Callback.native { event: ScrollEvent -> offsets += event.contentOffset })
  }

  private fun dragUp(dy: Float) {
    val view = scrollView.nativeState.view
    val density = scrollView.nativeState.density
    val x = (viewport / 2).toFloat() * density
    val down = SystemClock.uptimeMillis()
    val moves = 10
    val rests = 20
    val frame = 16L
    fun send(action: Int, step: Int) {
      val progress = minOf(step, moves).toFloat() / moves
      val y = (250f - dy * progress) * density
      val event = MotionEvent.obtain(down, down + step * frame, action, x, y, 0)
      view.dispatchTouchEvent(event)
      event.recycle()
    }
    send(MotionEvent.ACTION_DOWN, 0)
    for (step in 1..moves + rests) send(MotionEvent.ACTION_MOVE, step)
    send(MotionEvent.ACTION_UP, moves + rests)
    shadowOf(Looper.getMainLooper()).idleFor(Duration.ofMillis((moves + rests) * frame))
  }

  /** The real Material lookup a bottom sheet uses to pick the view whose scroll position gates sheet drags. */
  private fun sheetScrollingChild(): View? {
    val method = BottomSheetBehavior::class.java.getDeclaredMethod("findScrollingChild", View::class.java)
    method.isAccessible = true
    return method.invoke(BottomSheetBehavior<View>(), scrollView.nativeState.view) as View?
  }

  @Test fun theSheetScrollingChildReportsScrolledContent() {
    mount()
    scrollView.isNestedScrollingEnabled = true
    dragUp(200f)
    val y = offsets.lastOrNull()?.y ?: 0.0
    assertTrue("Expected the content to scroll first, but y=$y", y > 100)
    val child = sheetScrollingChild()
    assertTrue("Expected a sheet scrolling child with nested scrolling on", child != null)
    assertTrue(
      "Sheet scrolling child ${child!!.javaClass.simpleName} reports canScrollVertically(-1)=false at content y=$y",
      child.canScrollVertically(-1),
    )
  }

  @Test fun noSheetScrollingChildWhenNestedScrollingIsOff() {
    mount()
    scrollView.isNestedScrollingEnabled = false
    val child = sheetScrollingChild()
    assertNull("Sheet found scrolling child ${child?.javaClass?.simpleName} with isNestedScrollingEnabled=false", child)
  }
}
