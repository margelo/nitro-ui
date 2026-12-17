package com.margelo.nitro.renderer

import android.os.Looper
import android.view.Choreographer
import android.view.ViewTreeObserver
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

// A view that gets its first background requests a layout. That pass must not move a view in a frame animation
// to the end of the animation.
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowLayoutNode::class])
@LooperMode(LooperMode.Mode.PAUSED)
class FrameAnimationTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()
  private val root = FrameLayout(activity)
  private val red = 0xff0000ff.toDouble()
  private val start = Frame(0.0, 0.0, 50.0, 50.0)
  private val end = Frame(200.0, 0.0, 50.0, 50.0)
  private lateinit var parent: HybridView

  @Before fun attachHost() {
    activity.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    controller.setup()
    activity.setContentView(root)
    AndroidHost.attach(activity) {}
    RuntimeResources.setActive(true)
    parent = HybridView(ViewState(NitroViewGroup(AndroidHost.context)))
    root.addView(parent.nativeState.view)
    parent.setFrame(Frame(0.0, 0.0, 400.0, 400.0))
  }

  @After fun detachHost() {
    controller.pause()
    controller.stop()
    controller.destroy()
    AndroidHost.detach(activity, preserve = false)
    RuntimeResources.close()
  }

  private fun mountChild(frame: Frame): HybridView {
    val child = HybridView(ViewState(NitroViewGroup(AndroidHost.context)))
    parent.appendChild(child)
    child.setFrame(frame)
    return child
  }

  private fun idle(millis: Long) = shadowOf(Looper.getMainLooper()).idleFor(Duration.ofMillis(millis))

  /**
   * Runs a one second linear animation of [changes] and returns the left edge of [view], in points, at each draw.
   * [midway] runs in the animation phase of a frame partway through, before that frame's layout pass.
   */
  private fun drawnLefts(view: HybridView, midway: () -> Unit = {}, changes: () -> Unit): List<Double> {
    idle(16)
    val state = view.nativeState
    val lefts = mutableListOf<Double>()
    val listener = ViewTreeObserver.OnPreDrawListener {
      lefts += state.view.left / state.density.toDouble()
      true
    }
    root.viewTreeObserver.addOnPreDrawListener(listener)
    val choreographer = Choreographer.getInstance()
    var frames = 0
    val counter = object : Choreographer.FrameCallback {
      override fun doFrame(frameTimeNanos: Long) {
        frames += 1
        if (frames == 10) midway() else choreographer.postFrameCallback(this)
      }
    }
    val animator = HybridAnimator.capture(1.0, AnimationCurve.LINEAR, null, Callback.native { -> changes() })
    animator.startAnimation(null)
    choreographer.postFrameCallback(counter)
    idle(2000)
    root.viewTreeObserver.removeOnPreDrawListener(listener)
    assertTrue("Expected the animation to run past frame 10, but it ran $frames frames", frames == 10)
    return lefts
  }

  private fun assertMovesSteadily(lefts: List<Double>) {
    assertTrue("Expected draws during the animation, but there were ${lefts.size}", lefts.size > 2)
    assertTrue("Expected the first draw near the start, but the view was drawn at $lefts", lefts.first() < end.x / 2)
    for (index in 1 until lefts.size) {
      val steady = lefts[index] >= lefts[index - 1]
      assertTrue("Expected the view to move toward the end, but it was drawn at $lefts", steady)
    }
    assertEquals(end.x, lefts.last(), 0.5)
  }

  @Test fun aFrameAnimationWithAFirstColorStartsAtTheOldFrame() {
    val view = mountChild(start)
    val lefts = drawnLefts(view) {
      view.setFrame(end)
      view.setBackgroundColor(red)
    }
    assertMovesSteadily(lefts)
  }

  @Test fun aFrameAnimationWithAFirstRadiusStartsAtTheOldFrame() {
    val view = mountChild(start)
    val lefts = drawnLefts(view) {
      view.setFrame(end)
      view.cornerRadius = 8.0
    }
    assertMovesSteadily(lefts)
  }

  @Test fun aSiblingsFirstColorKeepsAnAnimatedViewInPlace() {
    val view = mountChild(start)
    val sibling = mountChild(Frame(0.0, 100.0, 50.0, 50.0))
    val lefts = drawnLefts(view, midway = { sibling.setBackgroundColor(red) }) { view.setFrame(end) }
    assertMovesSteadily(lefts)
  }

  @Test fun aFinishedFrameAnimationLeavesTheViewAtItsLayoutFrame() {
    val view = mountChild(start)
    drawnLefts(view) { view.setFrame(end) }
    assertEquals(null, view.nativeState.animatedFrame)
    view.setBackgroundColor(red)
    idle(16)
    assertEquals(end.x, view.nativeState.view.left / view.nativeState.density.toDouble(), 0.5)
  }
}
