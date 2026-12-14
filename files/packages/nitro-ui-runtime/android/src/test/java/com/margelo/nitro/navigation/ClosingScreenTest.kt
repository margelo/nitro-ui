package com.margelo.nitro.navigation

import android.os.Looper
import android.view.View
import androidx.fragment.app.FragmentActivity
import androidx.fragment.app.FragmentContainerView
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.renderer.AndroidHost
import com.margelo.nitro.renderer.HybridViewController
import java.time.Duration
import org.junit.After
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
class ClosingScreenTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()
  private val frameTime = Duration.ofMillis(16)
  private lateinit var stack: HybridNavigationStack
  private lateinit var home: HybridNavigationScreen
  private lateinit var first: HybridNavigationScreen

  @Before fun mountStack() {
    ShadowChoreographer.setPaused(true)
    ShadowChoreographer.setFrameDelay(frameTime)
    activity.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    controller.setup()
    val host = FragmentContainerView(activity)
    host.id = View.generateViewId()
    activity.setContentView(host)
    AndroidHost.attach(activity) {}
    RuntimeResources.setActive(true)
    val parent = HybridViewController()
    stack = HybridNavigationStack.constructor()
    parent.fragment.content = stack.nativeState.view
    val transaction = activity.supportFragmentManager.beginTransaction()
    transaction.add(host.id, parent.fragment)
    transaction.commitNow()
    home = HybridNavigationScreen.constructor()
    first = HybridNavigationScreen.constructor()
    stack.appendChild(home)
    stack.appendChild(first)
    stack.attachTo(parent)
    advanceFrames(60)
  }

  @After fun unmountStack() {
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

  private fun describe(name: String, screen: HybridNavigationScreen): String {
    val f = screen.fragment
    return "$name added=${f.isAdded} hidden=${f.isHidden} viewAttached=${f.view?.isAttachedToWindow} contentAttached=${screen.nativeState.view.isAttachedToWindow}"
  }

  private fun assertShown(name: String, screen: HybridNavigationScreen) {
    val f = screen.fragment
    val ok = f.isAdded && !f.isHidden && f.view?.isAttachedToWindow == true && screen.nativeState.view.isAttachedToWindow
    assertTrue("Expected shown: " + describe(name, screen), ok)
  }

  @Test fun pushWhileAScreenLeaves() {
    assertShown("first (before)", first)
    first.isClosing = true
    advanceFrames(2)
    val second = HybridNavigationScreen.constructor()
    stack.insertBefore(second, first)
    advanceFrames(60)
    assertShown("second", second)
    assertFalse("Closing screen still added: " + describe("first", first), first.fragment.isAdded)
    assertTrue("Home should be hidden: " + describe("home", home), home.fragment.isHidden)
    // React unmounts the closing screen once it has left the window.
    stack.removeChild(first)
    advanceFrames(10)
    assertShown("second after removeChild(first)", second)
    // Going back from Second shows Home.
    second.isClosing = true
    advanceFrames(60)
    assertShown("home after second closes", home)
  }

  @Test fun leavingScreenShownAgainDuringItsExit() {
    first.isClosing = true
    advanceFrames(2)
    first.isClosing = false
    advanceFrames(60)
    assertShown("first reopened mid-exit", first)
    assertTrue("Home should be hidden: " + describe("home", home), home.fragment.isHidden)
  }

  @Test fun leavingScreenShownAgainAfterItsExit() {
    first.isClosing = true
    advanceFrames(60)
    assertFalse("Closed screen still added: " + describe("first", first), first.fragment.isAdded)
    first.isClosing = false
    advanceFrames(60)
    assertShown("first reopened after exit", first)
  }
}
