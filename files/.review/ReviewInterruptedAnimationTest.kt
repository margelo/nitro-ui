package com.margelo.nitro.navigation

import android.graphics.Bitmap
import android.graphics.Canvas
import android.os.Looper
import android.os.SystemClock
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
import org.robolectric.shadows.ShadowChoreographer
import org.robolectric.util.ReflectionHelpers

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowLayoutNode::class])
@LooperMode(LooperMode.Mode.PAUSED)
class ReviewInterruptedAnimationTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()
  private val frameTime = Duration.ofMillis(16)
  private lateinit var stack: HybridNavigationStack
  private lateinit var root: HybridNavigationScreen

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
    root = HybridNavigationScreen.constructor()
    stack.appendChild(root)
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

  private fun drawFrames(count: Int) {
    val content = stack.nativeState.view
    val bitmap = Bitmap.createBitmap(content.width, content.height, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)
    val attachInfo: Any = ReflectionHelpers.getField(content, "mAttachInfo")
    repeat(count) {
      ReflectionHelpers.setField(attachInfo, "mDrawingTime", SystemClock.uptimeMillis())
      content.draw(canvas)
      advanceFrames(1)
    }
    bitmap.recycle()
  }

  private fun screen(animation: ScreenAnimation): HybridNavigationScreen {
    val screen = HybridNavigationScreen.constructor()
    screen.animation = animation
    return screen
  }

  private fun describe(name: String, view: View) =
    "REVIEW $name visibility=${view.visibility} animation=${view.animation} layer=${view.layerType} attached=${view.isAttachedToWindow}"

  @Test fun backDuringASlidePushSettlesOnTheRevealedScreen() {
    val below = root.fragment.requireView()
    val top = screen(ScreenAnimation.SLIDE_FROM_RIGHT)
    stack.appendChild(top)
    val opened = top.fragment.requireView()
    drawFrames(5)
    println("REVIEW mid-push below.animation=${below.animation} opened.animation=${opened.animation}")
    activity.onBackPressedDispatcher.onBackPressed()
    drawFrames(40)
    advanceFrames(30)
    println(describe("revealed", below))
    println(describe("closed", opened))
    assertFalse("closed fragment removed", top.fragment.isAdded)
    assertEquals("revealed visible", View.VISIBLE, below.visibility)
    assertNull("revealed animation cleared", below.animation)
    assertEquals("revealed layer", View.LAYER_TYPE_NONE, below.layerType)
    assertNull("root preset cleared", root.fragment.nextAnimation)
    assertNull("top preset cleared", top.fragment.nextAnimation)
    assertTrue("revealed still in the stack", below.parent === stack.nativeState.view)
  }

  @Test fun pushDuringASlidePushSettlesOnTheNewestScreen() {
    val below = root.fragment.requireView()
    val first = screen(ScreenAnimation.SLIDE_FROM_RIGHT)
    stack.appendChild(first)
    val firstView = first.fragment.requireView()
    drawFrames(5)
    val second = screen(ScreenAnimation.FADE)
    stack.appendChild(second)
    val secondView = second.fragment.requireView()
    drawFrames(40)
    advanceFrames(30)
    println(describe("root", below))
    println(describe("first", firstView))
    println(describe("second", secondView))
    assertEquals("newest visible", View.VISIBLE, secondView.visibility)
    assertNull("newest animation cleared", secondView.animation)
    assertEquals("newest layer", View.LAYER_TYPE_NONE, secondView.layerType)
    assertEquals("first hidden", View.GONE, firstView.visibility)
    assertEquals("root hidden", View.GONE, below.visibility)
    assertEquals("first layer", View.LAYER_TYPE_NONE, firstView.layerType)
    assertNull(root.fragment.nextAnimation)
    assertNull(first.fragment.nextAnimation)
    assertNull(second.fragment.nextAnimation)
  }
}
