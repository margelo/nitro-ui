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
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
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

// Reuses ShadowLayoutNode declared in PredictiveBackTest.kt (same package).
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowLayoutNode::class])
@LooperMode(LooperMode.Mode.PAUSED)
class FirstScreenFadeTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()
  private val frameTime = Duration.ofMillis(16)
  private lateinit var stack: HybridNavigationStack
  private lateinit var parent: HybridViewController

  @Before fun mount() {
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
    stack = HybridNavigationStack.constructor()
    parent.fragment.content = stack.nativeState.view
    val transaction = activity.supportFragmentManager.beginTransaction()
    transaction.add(host.id, parent.fragment)
    transaction.commitNow()
    advanceFrames(5)
  }

  @After fun unmount() {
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

  private fun fading(screen: HybridNavigationScreen): Boolean {
    val animation = screen.fragment.view?.animation
    return animation != null && !animation.hasEnded()
  }

  private fun describe(screen: HybridNavigationScreen): String {
    val view = screen.fragment.view
    val animation = view?.animation
    return "view=${view?.javaClass?.simpleName} animation=${animation?.javaClass?.simpleName} ended=${animation?.hasEnded()} visibility=${view?.visibility}"
  }

  @Test fun firstScreenArrivingAfterAttachDoesNotFade() {
    stack.attachTo(parent)
    advanceFrames(5)
    assertTrue("precondition: stack view attached to window", stack.nativeState.view.isAttachedToWindow)
    val root = HybridNavigationScreen.constructor()
    stack.appendChild(root)
    assertNotNull("root fragment view must be created", root.fragment.view)
    println("FIRST_AFTER_ATTACH " + describe(root))
    assertFalse("First screen fades in: ${describe(root)}", fading(root))
  }

  @Test fun firstScreenAppendedBeforeAttachDoesNotFade() {
    val root = HybridNavigationScreen.constructor()
    stack.appendChild(root)
    stack.attachTo(parent)
    assertNotNull("root fragment view must be created", root.fragment.view)
    println("FIRST_BEFORE_ATTACH " + describe(root))
    assertFalse("First screen fades in: ${describe(root)}", fading(root))
  }

  @Test fun pushAndPopStillFade() {
    stack.attachTo(parent)
    val root = HybridNavigationScreen.constructor()
    stack.appendChild(root)
    advanceFrames(60)
    assertFalse("root animation must settle: ${describe(root)}", fading(root))
    val detail = HybridNavigationScreen.constructor()
    stack.appendChild(detail)
    println("PUSH " + describe(detail))
    assertTrue("Push must fade in the new screen: ${describe(detail)}", fading(detail))
    advanceFrames(60)
    assertFalse("push animation must settle: ${describe(detail)}", fading(detail))
    activity.onBackPressedDispatcher.onBackPressed()
    println("POP " + describe(root))
    assertTrue("Pop must fade in the previous screen: ${describe(root)}", fading(root))
    advanceFrames(60)
    assertEquals(View.VISIBLE, root.fragment.requireView().visibility)
  }
}
