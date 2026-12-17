package com.margelo.nitro.navigation

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Matrix
import android.os.Looper
import android.os.SystemClock
import android.view.View
import android.view.animation.Transformation
import androidx.fragment.app.FragmentActivity
import androidx.fragment.app.FragmentContainerView
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.renderer.AndroidHost
import com.margelo.nitro.renderer.HybridViewController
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
import org.robolectric.shadows.ShadowChoreographer
import org.robolectric.util.ReflectionHelpers

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowLayoutNode::class])
@LooperMode(LooperMode.Mode.PAUSED)
class StackAnimationTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()
  private val frameTime = Duration.ofMillis(16)
  private lateinit var stack: HybridNavigationStack
  private lateinit var root: HybridNavigationScreen

  /** Where a screen is and how opaque it is at the start and end of its animation. */
  private data class Motion(
    val startX: Float,
    val startY: Float,
    val startAlpha: Float,
    val endX: Float,
    val endY: Float,
    val endAlpha: Float,
  )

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
    val main = Looper.getMainLooper()
    val clock = shadowOf(main)
    repeat(count) { clock.idleFor(frameTime) }
  }

  private fun screen(animation: ScreenAnimation): HybridNavigationScreen {
    val screen = HybridNavigationScreen.constructor()
    screen.animation = animation
    return screen
  }

  private fun push(screen: HybridNavigationScreen) {
    stack.appendChild(screen)
    advanceFrames(60)
  }

  // Samples the view animation the stack gave this screen, which also ends it.
  private fun motion(view: View): Motion {
    val animation = checkNotNull(view.animation) { "The screen must be animating." }
    val parent = view.parent
    check(parent is View)
    // A screen fills the stack, and one that was just added is not laid out yet.
    assertTrue("The stack must be laid out", parent.width > 0 && parent.height > 0)
    animation.initialize(parent.width, parent.height, parent.width, parent.height)
    animation.startTime = 0L
    val start = Transformation()
    animation.getTransformation(0L, start)
    val end = Transformation()
    animation.getTransformation(animation.duration, end)
    val startValues = FloatArray(9)
    start.matrix.getValues(startValues)
    val endValues = FloatArray(9)
    end.matrix.getValues(endValues)
    return Motion(
      startX = startValues[Matrix.MTRANS_X],
      startY = startValues[Matrix.MTRANS_Y],
      startAlpha = start.alpha,
      endX = endValues[Matrix.MTRANS_X],
      endY = endValues[Matrix.MTRANS_Y],
      endAlpha = end.alpha,
    )
  }

  private fun assertMotion(expected: Motion, view: View) {
    val actual = motion(view)
    assertEquals("start x", expected.startX, actual.startX, 0.5f)
    assertEquals("start y", expected.startY, actual.startY, 0.5f)
    assertEquals("start alpha", expected.startAlpha, actual.startAlpha, 0.001f)
    assertEquals("end x", expected.endX, actual.endX, 0.5f)
    assertEquals("end y", expected.endY, actual.endY, 0.5f)
    assertEquals("end alpha", expected.endAlpha, actual.endAlpha, 0.001f)
  }

  private fun stackWidth() = stack.nativeState.view.width.toFloat()

  private fun still(alpha: Float = 1f) = Motion(0f, 0f, alpha, 0f, 0f, alpha)

  private fun fade(from: Float, to: Float) = Motion(0f, 0f, from, 0f, 0f, to)

  private fun slideX(from: Float, to: Float) = Motion(from, 0f, 1f, to, 0f, 1f)

  // Opens a screen and captures both screens' views before the stack starts the animations.
  private fun open(next: HybridNavigationScreen): Pair<View, View> {
    val below = root.fragment.requireView()
    stack.appendChild(next)
    return below to next.fragment.requireView()
  }

  // Closes the top screen with the toolbar or a Back press, which animates, and captures the views.
  private fun closeTop(top: HybridNavigationScreen, below: HybridNavigationScreen): Pair<View, View> {
    val closing = top.fragment.requireView()
    val revealed = below.fragment.requireView()
    activity.onBackPressedDispatcher.onBackPressed()
    return closing to revealed
  }

  // Draws the stack once per frame, which is where views start and finish their animations.
  // The window does not draw under Robolectric, so the frame time views animate by is set here.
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

  @Test fun aFadingScreenDrawsThroughAHardwareLayerOnlyWhileItFades() {
    val (below, opened) = open(screen(ScreenAnimation.FADE))
    drawFrames(1)
    assertEquals(View.LAYER_TYPE_HARDWARE, opened.layerType)
    assertEquals(View.LAYER_TYPE_NONE, below.layerType)
    drawFrames(40)
    assertEquals(null, opened.animation)
    assertEquals(View.LAYER_TYPE_NONE, opened.layerType)
  }

  @Test fun aSlidingScreenNeedsNoLayer() {
    val (below, opened) = open(screen(ScreenAnimation.SLIDE_FROM_RIGHT))
    drawFrames(1)
    assertEquals(View.LAYER_TYPE_NONE, opened.layerType)
    assertEquals(View.LAYER_TYPE_NONE, below.layerType)
  }

  @Test fun backDuringAFadeReleasesTheClosingScreensLayer() {
    val top = screen(ScreenAnimation.FADE)
    val (_, opened) = open(top)
    drawFrames(1)
    assertEquals(View.LAYER_TYPE_HARDWARE, opened.layerType)
    val (closing, revealed) = closeTop(top, root)
    drawFrames(1)
    assertEquals(View.LAYER_TYPE_NONE, closing.layerType)
    assertEquals(View.LAYER_TYPE_HARDWARE, revealed.layerType)
    drawFrames(40)
    assertEquals(View.LAYER_TYPE_NONE, closing.layerType)
    assertEquals(View.LAYER_TYPE_NONE, revealed.layerType)
  }

  @Test fun theDefaultAnimationStillCrossFades() {
    val (below, opened) = open(screen(ScreenAnimation.DEFAULT))
    assertMotion(fade(0f, 1f), opened)
    assertMotion(fade(1f, 0f), below)
  }

  @Test fun fadeFadesTheOpeningScreenInOverTheScreenBelow() {
    val (below, opened) = open(screen(ScreenAnimation.FADE))
    assertMotion(fade(0f, 1f), opened)
    assertMotion(still(), below)
  }

  // The closing screen is drawn below the screen it reveals, which fades in over it.
  @Test fun fadeFadesTheRevealedScreenInOverTheClosingScreen() {
    val top = screen(ScreenAnimation.FADE)
    push(top)
    val (closing, revealed) = closeTop(top, root)
    assertMotion(still(), closing)
    assertMotion(fade(0f, 1f), revealed)
  }

  @Test fun slideFromRightPushesTheScreenBelowOutToTheLeft() {
    val (below, opened) = open(screen(ScreenAnimation.SLIDE_FROM_RIGHT))
    val width = stackWidth()
    assertMotion(slideX(width, 0f), opened)
    assertMotion(slideX(0f, -width), below)
  }

  @Test fun slideFromRightClosesBackToTheRight() {
    val top = screen(ScreenAnimation.SLIDE_FROM_RIGHT)
    push(top)
    val (closing, revealed) = closeTop(top, root)
    val width = stackWidth()
    assertMotion(slideX(0f, width), closing)
    assertMotion(slideX(-width, 0f), revealed)
  }

  @Test fun slideFromLeftMirrorsSlideFromRight() {
    val top = screen(ScreenAnimation.SLIDE_FROM_LEFT)
    val (below, opened) = open(top)
    val width = stackWidth()
    assertMotion(slideX(-width, 0f), opened)
    assertMotion(slideX(0f, width), below)
    advanceFrames(60)
    val (closing, revealed) = closeTop(top, root)
    assertMotion(slideX(0f, -width), closing)
    assertMotion(slideX(width, 0f), revealed)
  }

  @Test fun closingUsesTheClosingScreensAnimation() {
    val middle = screen(ScreenAnimation.FADE)
    push(middle)
    val top = screen(ScreenAnimation.SLIDE_FROM_RIGHT)
    push(top)
    val (closing, revealed) = closeTop(top, middle)
    val width = stackWidth()
    assertMotion(slideX(0f, width), closing)
    assertMotion(slideX(-width, 0f), revealed)
  }

  @Test fun replacingTheTopScreenOpensWithTheNewScreensAnimation() {
    val top = screen(ScreenAnimation.FADE)
    push(top)
    val replaced = top.fragment.requireView()
    val replacement = screen(ScreenAnimation.SLIDE_FROM_RIGHT)
    stack.setScreens(listOf(root, replacement), animated = true)
    val opened = replacement.fragment.requireView()
    val width = stackWidth()
    assertMotion(slideX(width, 0f), opened)
    assertMotion(slideX(0f, -width), replaced)
  }
}
