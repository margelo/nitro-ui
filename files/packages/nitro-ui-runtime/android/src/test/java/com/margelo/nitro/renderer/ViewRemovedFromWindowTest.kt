package com.margelo.nitro.renderer

import android.os.Looper
import android.view.View
import androidx.fragment.app.FragmentActivity
import androidx.fragment.app.FragmentContainerView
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
import org.robolectric.shadows.ShadowChoreographer

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowLayoutNode::class])
@LooperMode(LooperMode.Mode.PAUSED)
class ViewRemovedFromWindowTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()
  private val frameTime = Duration.ofMillis(16)
  private lateinit var parent: HybridViewController
  private lateinit var child: HybridViewController
  private var removedCalls = 0
  private var dismissed = 0

  @Before fun presentChild() {
    ShadowChoreographer.setPaused(true)
    ShadowChoreographer.setFrameDelay(frameTime)
    activity.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    controller.setup()
    val host = FragmentContainerView(activity)
    host.id = View.generateViewId()
    activity.setContentView(host)
    AndroidHost.attach(activity) {}
    RuntimeResources.setActive(true)
    parent = HybridViewController()
    val transaction = activity.supportFragmentManager.beginTransaction()
    transaction.add(host.id, parent.fragment)
    transaction.commitNow()
    child = HybridViewController()
    val presented: Callback<() -> Unit> = Callback.native {}
    parent.present(child, false, presented)
    advanceFrames(10)
    assertTrue("Precondition: presented child view should be in a window", child.isViewInWindow)
    val listener: Callback<() -> Unit> = Callback.native {
      removedCalls += 1
      Unit
    }
    child.addOnViewRemovedFromWindowListener(listener)
  }

  @After fun tearDown() {
    controller.pause()
    controller.stop()
    controller.destroy()
    AndroidHost.detach(activity, preserve = false)
    RuntimeResources.close()
  }

  private fun advanceFrames(count: Int) {
    val clock = shadowOf(Looper.getMainLooper())
    repeat(count) { clock.idleFor(frameTime) }
  }

  private fun completion(): Callback<() -> Unit> = Callback.native {
    dismissed += 1
    Unit
  }

  @Test fun animatedDismissKeepsViewInWindowUntilAnimationEndsThenFiresOnce() {
    child.dismiss(true, completion())
    var firstRemovedFrame = -1
    var firstOutOfWindowFrame = -1
    var inWindowAfterFrame2 = false
    var callsAtFrame2 = -1
    for (frame in 1..90) {
      advanceFrames(1)
      if (frame == 2) { inWindowAfterFrame2 = child.isViewInWindow; callsAtFrame2 = removedCalls }
      if (firstRemovedFrame < 0 && removedCalls > 0) firstRemovedFrame = frame
      if (firstOutOfWindowFrame < 0 && !child.isViewInWindow) firstOutOfWindowFrame = frame
    }
    println("RESULT animated: firstRemovedFrame=$firstRemovedFrame (~${firstRemovedFrame * 16}ms) firstOutOfWindowFrame=$firstOutOfWindowFrame removedCalls=$removedCalls dismissed=$dismissed inWindowAfterFrame2=$inWindowAfterFrame2 callsAtFrame2=$callsAtFrame2")
    assertTrue("View should still be in window 32ms into the exit animation", inWindowAfterFrame2)
    assertEquals("Listener fired 32ms into the exit animation", 0, callsAtFrame2)
    assertEquals("Listener should fire exactly once", 1, removedCalls)
    assertFalse("View should be out of the window after the animation", child.isViewInWindow)
    assertEquals("Dismiss completion should run once", 1, dismissed)
    assertTrue("Listener fired too early: frame $firstRemovedFrame", firstRemovedFrame * 16 >= 160)
  }

  @Test fun nonAnimatedDismissFiresListenerOnce() {
    child.dismiss(false, completion())
    advanceFrames(5)
    println("RESULT nonAnimated: removedCalls=$removedCalls inWindow=${child.isViewInWindow} dismissed=$dismissed")
    assertEquals("Listener should fire exactly once", 1, removedCalls)
    assertFalse("View should be out of the window", child.isViewInWindow)
  }
}
