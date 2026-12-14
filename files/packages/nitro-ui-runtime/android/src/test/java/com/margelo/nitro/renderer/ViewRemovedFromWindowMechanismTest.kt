package com.margelo.nitro.renderer

import android.os.Bundle
import android.os.Looper
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import androidx.fragment.app.Fragment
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

class PlainControlFragment : Fragment() {
  override fun onCreateView(inflater: LayoutInflater, container: ViewGroup?, savedInstanceState: Bundle?): View =
    View(requireContext())
}

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowLayoutNode::class])
@LooperMode(LooperMode.Mode.PAUSED)
class ViewRemovedFromWindowMechanismTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()
  private val frameTime = Duration.ofMillis(16)
  private lateinit var host: FragmentContainerView
  private var removedCalls = 0

  @Before fun setUp() {
    ShadowChoreographer.setPaused(true)
    ShadowChoreographer.setFrameDelay(frameTime)
    activity.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    controller.setup()
    host = FragmentContainerView(activity)
    host.id = View.generateViewId()
    activity.setContentView(host)
    AndroidHost.attach(activity) {}
    RuntimeResources.setActive(true)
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

  private fun presentChild(): HybridViewController {
    val parent = HybridViewController()
    val transaction = activity.supportFragmentManager.beginTransaction()
    transaction.add(host.id, parent.fragment)
    transaction.commitNow()
    val child = HybridViewController()
    val presented: Callback<() -> Unit> = Callback.native {}
    parent.present(child, false, presented)
    advanceFrames(10)
    assertTrue("Precondition: presented child view should be in a window", child.isViewInWindow)
    val listener: Callback<() -> Unit> = Callback.native {
      removedCalls += 1
      Unit
    }
    child.addOnViewRemovedFromWindowListener(listener)
    return child
  }

  @Test fun viewInTransitionStaysInWindowUntilTransitionEnds() {
    val child = presentChild()
    val view = child.fragment.requireView()
    val container = view.parent as ViewGroup
    container.startViewTransition(view)
    container.removeView(view)
    val inWindowDuring = child.isViewInWindow
    val callsDuring = removedCalls
    advanceFrames(3)
    val inWindowLater = child.isViewInWindow
    val callsLater = removedCalls
    container.endViewTransition(view)
    advanceFrames(1)
    println("RESULT transition: inWindowDuring=$inWindowDuring callsDuring=$callsDuring inWindowAfter3Frames=$inWindowLater callsAfter3Frames=$callsLater inWindowAfterEnd=${child.isViewInWindow} callsAfterEnd=$removedCalls")
    assertTrue("View in transition should still be in window", inWindowDuring)
    assertEquals("Listener fired while view was in transition", 0, callsDuring)
    assertTrue("View in transition should still be in window after frames", inWindowLater)
    assertEquals("Listener fired during transition frames", 0, callsLater)
    assertFalse("View should leave window at endViewTransition", child.isViewInWindow)
    assertEquals("Listener should fire exactly once at endViewTransition", 1, removedCalls)
  }

  @Test fun animatedDismissTimeline() {
    val child = presentChild()
    val view = child.fragment.requireView()
    var dismissed = 0
    var frame = 0
    var dismissedFrame = -1
    val completion: Callback<() -> Unit> = Callback.native {
      dismissed += 1
      if (dismissedFrame < 0) dismissedFrame = frame
      Unit
    }
    child.dismiss(true, completion)
    val inWindowAtZero = child.isViewInWindow
    val callsAtZero = removedCalls
    val animationAtZero = view.animation
    val hasParentAtZero = view.parent != null
    val original = child.fragment.onTransitionFinished
    var finishedFrame = -1
    if (original != null) {
      child.fragment.onTransitionFinished = {
        finishedFrame = frame
        original.invoke()
      }
    }
    var removedFrame = -1
    for (i in 1..60) {
      frame = i
      advanceFrames(1)
      if (removedFrame < 0 && removedCalls > 0) removedFrame = i
    }
    println("RESULT animatedTimeline: inWindowAtZero=$inWindowAtZero callsAtZero=$callsAtZero animationAtZero=${animationAtZero?.javaClass?.simpleName} duration=${animationAtZero?.duration} hasParentAtZero=$hasParentAtZero transitionPendingAfterCommit=${original != null} finishedFrame=$finishedFrame removedFrame=$removedFrame dismissedFrame=$dismissedFrame removedCalls=$removedCalls dismissed=$dismissed")
    assertTrue("View should still be in window right after an animated dismiss commits", inWindowAtZero)
    assertEquals("Listener should fire exactly once", 1, removedCalls)
  }

  @Test fun plainFragmentFadeOutControl() {
    val fragment = PlainControlFragment()
    val add = activity.supportFragmentManager.beginTransaction()
    add.add(host.id, fragment)
    add.commitNow()
    advanceFrames(10)
    val view = fragment.requireView()
    var frame = 0
    var detachedFrame = -1
    view.addOnAttachStateChangeListener(
      object : View.OnAttachStateChangeListener {
        override fun onViewAttachedToWindow(v: View) = Unit
        override fun onViewDetachedFromWindow(v: View) {
          if (detachedFrame < 0) detachedFrame = frame
        }
      },
    )
    val remove = activity.supportFragmentManager.beginTransaction()
    remove.setReorderingAllowed(true)
    remove.setCustomAnimations(android.R.anim.fade_in, android.R.anim.fade_out)
    remove.remove(fragment)
    remove.commitNow()
    val attachedAtZero = view.isAttachedToWindow
    val animationAtZero = view.animation
    for (i in 1..60) {
      frame = i
      advanceFrames(1)
    }
    println("RESULT plainControl: attachedAtZero=$attachedAtZero animationAtZero=${animationAtZero?.javaClass?.simpleName} detachedFrame=$detachedFrame attachedAtEnd=${view.isAttachedToWindow}")
    assertTrue("Control: plain fragment view should stay attached right after animated removal", attachedAtZero)
  }
}
