package com.margelo.nitro.renderer

import android.os.Looper
import android.widget.FrameLayout
import androidx.fragment.app.FragmentActivity
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.navigation.ShadowLayoutNode
import java.time.Duration
import org.junit.After
import org.junit.Assert.assertEquals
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
class LazyBackgroundProbeTest {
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
  private fun leftOf(v: HybridView) = v.nativeState.view.left / v.nativeState.density.toDouble()

  @Test fun probePlainViewHasNoBackground() {
    val view = mountChild(start)
    idle(16)
    println("PROBE plain background=" + view.nativeState.view.background)
    assertNull(view.nativeState.view.background)
  }

  @Test fun probeSpringFrameAnimationWithFirstColor() {
    val view = mountChild(start)
    idle(16)
    val animator = HybridAnimator.capture(0.5, AnimationCurve.LINEAR, 1.0, Callback.native { ->
      view.setFrame(end)
      view.setBackgroundColor(red)
    })
    animator.startAnimation(null)
    val lefts = (1..150).map { idle(16); leftOf(view) }
    println("PROBE spring first=" + lefts.take(8) + " last=" + lefts.takeLast(3))
    assertTrue("Expected first sample near the start, got $lefts", lefts.first() < end.x / 2)
    for (i in 1 until lefts.size) {
      assertTrue("Expected steady motion, got $lefts", lefts[i] >= lefts[i - 1] - 0.5)
    }
    assertEquals(end.x, lefts.last(), 0.5)
  }

  @Test fun probePausedAnimationSurvivesSiblingFirstColor() {
    val view = mountChild(start)
    val sibling = mountChild(Frame(0.0, 100.0, 50.0, 50.0))
    idle(16)
    val animator = HybridAnimator.capture(1.0, AnimationCurve.LINEAR, null, Callback.native { -> view.setFrame(end) })
    animator.startAnimation(null)
    idle(400)
    animator.pauseAnimation()
    idle(32)
    val paused = leftOf(view)
    sibling.setBackgroundColor(red)
    idle(64)
    val after = leftOf(view)
    println("PROBE paused=$paused afterSiblingColor=$after")
    assertTrue("Expected a paused position mid-way, got $paused", paused > 0.0 && paused < end.x)
    assertEquals(paused, after, 0.5)
  }

  @Test fun probeSameFrameDuringAnimationKeepsPosition() {
    val view = mountChild(start)
    idle(16)
    val animator = HybridAnimator.capture(1.0, AnimationCurve.LINEAR, null, Callback.native { -> view.setFrame(end) })
    animator.startAnimation(null)
    idle(400)
    val before = leftOf(view)
    view.setFrame(end)
    val after = leftOf(view)
    println("PROBE sameFrame before=$before after=$after")
    idle(1000)
    assertEquals(before, after, 0.5)
    assertEquals(end.x, leftOf(view), 0.5)
  }
}
