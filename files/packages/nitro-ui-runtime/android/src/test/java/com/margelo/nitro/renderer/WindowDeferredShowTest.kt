package com.margelo.nitro.renderer

import android.os.Bundle
import android.os.Looper
import android.view.View
import androidx.fragment.app.FragmentActivity
import androidx.fragment.app.FragmentContainerView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleRegistry
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.navigation.ShadowLayoutNode
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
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
class WindowDeferredShowTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()
  private lateinit var root: HybridViewController
  private lateinit var window: HybridWindow

  @Before fun setUp() {
    activity.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    controller.setup()
    val host = FragmentContainerView(activity)
    host.id = View.generateViewId()
    activity.setContentView(host)
    AndroidHost.attach(activity) {}
    RuntimeResources.setActive(true)
    root = HybridViewController()
    window = HybridWindow.constructor(HybridWindowScene(), root)
    idle()
  }

  @After fun tearDown() {
    runCatching { window.close() }
    val state = activity.lifecycle.currentState
    if (state.isAtLeast(Lifecycle.State.RESUMED)) runCatching { controller.pause() }
    if (state.isAtLeast(Lifecycle.State.STARTED)) runCatching { controller.stop() }
    if (state != Lifecycle.State.DESTROYED) runCatching { controller.destroy() }
    runCatching { AndroidHost.detach(activity, preserve = false) }
    runCatching { AndroidHost.clearSession() }
    runCatching { RuntimeResources.close() }
  }

  private fun idle() = shadowOf(Looper.getMainLooper()).idle()

  private fun observerCount() = (activity.lifecycle as LifecycleRegistry).observerCount

  /** Stops the Activity, then asks the window to show itself. Returns the observer count before the request. */
  private fun deferShow(): Int {
    controller.pause()
    controller.stop()
    controller.saveInstanceState(Bundle())
    idle()
    assertTrue("Expected the fragment manager to have saved state", activity.supportFragmentManager.isStateSaved)
    val before = observerCount()
    window.makeKeyAndVisible()
    assertEquals("The deferred show must register one observer", before + 1, observerCount())
    assertFalse(root.fragment.isAdded)
    return before
  }

  @Test fun aDeferredShowStillMountsOnTheNextStart() {
    val before = deferShow()
    controller.restart()
    idle()
    assertTrue("The deferred window must mount when the Activity starts again", root.fragment.isAdded)
    assertEquals("The observer must be removed after mounting", before, observerCount())
  }

  @Test fun closeRemovesThePendingShowObserver() {
    val before = deferShow()
    window.close()
    assertEquals("close() must remove the showOnStart observer", before, observerCount())
    controller.restart()
    idle()
    assertFalse("A closed window must not mount", root.fragment.isAdded)
  }

  @Test fun detachRemovesThePendingShowObserverAndALaterStartDoesNotMount() {
    val before = deferShow()
    AndroidHost.detach(activity, preserve = true)
    val failure = runCatching { controller.restart(); idle() }.exceptionOrNull()
    assertNull("Restarting after detach threw: " + failure, failure)
    assertFalse("A detached window must not mount", root.fragment.isAdded)
    assertEquals("onActivityDetached() must remove the showOnStart observer", before, observerCount())
  }
}
