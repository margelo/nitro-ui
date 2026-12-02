package com.margelo.nitro.navigation

import android.os.Looper
import android.view.View
import android.window.BackEvent
import android.window.OnBackInvokedCallback
import android.window.OnBackInvokedDispatcher
import androidx.activity.BackEventCompat
import androidx.fragment.app.FragmentActivity
import androidx.fragment.app.FragmentContainerView
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.renderer.AndroidHost
import com.margelo.nitro.renderer.Frame
import com.margelo.nitro.renderer.HybridViewController
import com.margelo.nitro.renderer.LayoutNode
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
import org.robolectric.annotation.Implements
import org.robolectric.annotation.LooperMode
import org.robolectric.shadows.ShadowChoreographer

// The JVM test uses Android layout directly. Only the native layout engine needs a shadow.
@Implements(LayoutNode::class, isInAndroidSdk = false, callThroughByDefault = false)
class ShadowLayoutNode

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowLayoutNode::class])
@LooperMode(LooperMode.Mode.PAUSED)
class PredictiveBackTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()
  private val dispatcher get() = activity.onBackPressedDispatcher
  private val frameTime = Duration.ofMillis(16)
  private val frames = mutableListOf<AndroidBackTransitionInput>()
  private var poppedScreens = 0.0
  private lateinit var stack: HybridNavigationStack
  private lateinit var root: HybridNavigationScreen
  private lateinit var incoming: HybridNavigationScreen
  private lateinit var outgoing: HybridNavigationScreen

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
    val transition = Callback.native { input: AndroidBackTransitionInput ->
      frames.add(input)
      AndroidBackTransitionFrame(outgoing = null, incoming = null)
    }
    root = HybridNavigationScreen.constructor()
    incoming = HybridNavigationScreen.constructor()
    outgoing = HybridNavigationScreen.constructor()
    incoming.androidBackTransition = transition
    outgoing.androidBackTransition = transition
    stack.appendChild(root)
    stack.appendChild(incoming)
    stack.appendChild(outgoing)
    stack.attachTo(parent)
    val listener = Callback.native { count: Double ->
      poppedScreens += count
    }
    stack.addOnPopListener(listener)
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

  private fun swipeEvent(progress: Float) = BackEventCompat(0f, 20f, progress, BackEventCompat.EDGE_LEFT)

  private fun startSwipe() {
    val start = swipeEvent(0f)
    val halfway = swipeEvent(0.5f)
    dispatcher.dispatchOnBackStarted(start)
    dispatcher.dispatchOnBackProgressed(halfway)
    advanceFrames(1)
    val previewStarted = frames.any { it.progress == 0.5 }
    assertTrue("The outgoing route must receive gesture progress", previewStarted)
  }

  @Test fun oneConfirmedSwipePopsOneScreen() {
    startSwipe()
    dispatcher.onBackPressed()
    advanceFrames(20)
    assertEquals(1.0, poppedScreens, 0.0)
    assertEquals(View.VISIBLE, incoming.fragment.requireView().visibility)
  }

  @Test fun twoBackActionsDuringTheFinishingAnimationPopTwoScreens() {
    startSwipe()
    dispatcher.onBackPressed()
    advanceFrames(1)
    val next = swipeEvent(0f)
    dispatcher.dispatchOnBackStarted(next)
    val halfway = swipeEvent(0.5f)
    dispatcher.dispatchOnBackProgressed(halfway)
    advanceFrames(4)
    dispatcher.onBackPressed()
    advanceFrames(30)
    assertEquals(2.0, poppedScreens, 0.0)
    assertEquals(View.VISIBLE, root.fragment.requireView().visibility)
  }

  @Test fun buttonBackDuringTheFinishingAnimationPopsTheNextScreen() {
    startSwipe()
    dispatcher.onBackPressed()
    advanceFrames(1)
    dispatcher.onBackPressed()
    advanceFrames(30)
    assertEquals(2.0, poppedScreens, 0.0)
    assertEquals(View.VISIBLE, root.fragment.requireView().visibility)
  }

  @Test fun buttonBackDuringTheFinalPopReachesTheActivity() {
    startSwipe()
    dispatcher.onBackPressed()
    advanceFrames(20)
    frames.clear()
    startSwipe()
    dispatcher.onBackPressed()
    advanceFrames(1)
    dispatcher.onBackPressed()
    assertTrue(activity.isFinishing)
    // The Activity handles Back directly. Pausing must still finish the confirmed pop.
    controller.pause()
    assertEquals(2.0, poppedScreens, 0.0)
  }

  @Test fun cancellingPreservesAnOpacityChangeMadeDuringTheSwipe() {
    startSwipe()
    outgoing.viewController.view.opacity = 0.4
    dispatcher.dispatchOnBackCancelled()
    advanceFrames(20)
    assertEquals(0.4, outgoing.viewController.view.opacity, 0.00001)
  }

  @Test fun previewOpacityDoesNotOverwriteTheContentOpacity() {
    outgoing.androidBackTransition = Callback.native { input: AndroidBackTransitionInput ->
      frames.add(input)
      val style = AndroidBackTransitionStyle(
        scale = null,
        translateX = null,
        translateY = null,
        opacity = 0.5,
        cornerRadius = null,
      )
      AndroidBackTransitionFrame(outgoing = style, incoming = null)
    }
    startSwipe()
    outgoing.viewController.view.opacity = 0.4
    dispatcher.dispatchOnBackProgressed(swipeEvent(0.7f))
    assertEquals(0.4, outgoing.viewController.view.opacity, 0.00001)
    assertEquals(0.5f, outgoing.fragment.requireView().alpha, 0.00001f)
    dispatcher.dispatchOnBackCancelled()
    advanceFrames(20)
    assertEquals(0.4, outgoing.viewController.view.opacity, 0.00001)
    assertEquals(1f, outgoing.fragment.requireView().alpha, 0.00001f)
  }

  @Test fun buttonBackDoesNotReportAnEdgeSwipe() {
    // Replay the API 36 button event through AndroidX on the same Robolectric SDK as the swipe tests.
    val button = BackEventCompat(Float.NaN, Float.NaN, 0f, BackEvent.EDGE_NONE)
    dispatcher.dispatchOnBackStarted(button)
    dispatcher.onBackPressed()
    advanceFrames(20)
    assertEquals(1.0, poppedScreens, 0.0)
    assertTrue("Button Back must bypass the gesture interpolator", frames.isEmpty())
  }

  @Test fun cancellationAtRestCleansUpWithoutAnotherAnimation() {
    startSwipe()
    val atEdge = swipeEvent(0f)
    dispatcher.dispatchOnBackProgressed(atEdge)
    dispatcher.dispatchOnBackCancelled()
    val frameCount = frames.size
    advanceFrames(6)
    val extraFrames = frames.size - frameCount
    val visibility = incoming.fragment.requireView().visibility
    assertEquals("Preview still visible after 96 ms and $extraFrames extra frames", View.GONE, visibility)
    assertEquals("Interpolator calls after the gesture returned to rest", 0, extraFrames)
  }

  @Test fun parentPreviewsBackDuringFinalChildPop() {
    checkParentPreview(framesAfterChildCommit = 1)
  }

  @Test fun parentPreviewsBackAfterFinalChildPop() {
    checkParentPreview(framesAfterChildCommit = 20)
  }

  private fun scaleWithProgress(inputs: MutableList<AndroidBackTransitionInput>) =
    Callback.native { input: AndroidBackTransitionInput ->
      inputs.add(input)
      val style = AndroidBackTransitionStyle(
        scale = 1.0 - 0.2 * input.progress,
        translateX = null,
        translateY = null,
        opacity = null,
        cornerRadius = null,
      )
      AndroidBackTransitionFrame(outgoing = style, incoming = null)
    }

  private fun checkParentPreview(framesAfterChildCommit: Int) {
    val child = HybridNavigationStack.constructor()
    val childRoot = HybridNavigationScreen.constructor()
    val childDetail = HybridNavigationScreen.constructor()
    val childFrames = mutableListOf<AndroidBackTransitionInput>()
    childDetail.androidBackTransition = scaleWithProgress(childFrames)
    outgoing.androidBackTransition = scaleWithProgress(frames)
    var childPops = 0.0
    val listener = Callback.native { count: Double -> childPops += count }
    child.addOnPopListener(listener)
    child.appendChild(childRoot)
    child.appendChild(childDetail)
    outgoing.appendChild(child)
    val bounds = Frame(0.0, 0.0, 320.0, 480.0)
    child.setFrame(bounds)
    child.attachTo(outgoing.viewController)
    advanceFrames(60)

    val start = swipeEvent(0f)
    val halfway = swipeEvent(0.5f)
    dispatcher.dispatchOnBackStarted(start)
    dispatcher.dispatchOnBackProgressed(halfway)
    advanceFrames(1)
    val childTracked = childFrames.any { it.progress == 0.5 }
    assertTrue("Child must track the first swipe", childTracked)
    dispatcher.onBackPressed()
    advanceFrames(framesAfterChildCommit)

    val next = swipeEvent(0.65f)
    dispatcher.dispatchOnBackStarted(start)
    dispatcher.dispatchOnBackProgressed(next)
    advanceFrames(2)
    val parentProgress = frames.map { it.progress }
    dispatcher.onBackPressed()
    advanceFrames(20)
    assertEquals("Child pops", 1.0, childPops, 0.0)
    assertEquals("Parent pops", 1.0, poppedScreens, 0.0)
    val parentTracked = parentProgress.any { it > 0.6 }
    assertTrue("Parent progress before release: $parentProgress", parentTracked)
  }

  @Test fun diagonalCancelCleansUpWhenBothSurfacesAreAtRest() {
    outgoing.androidBackTransition = scaleWithProgress(frames)
    startSwipe()
    val surface = outgoing.fragment.requireView()
    val previousSurface = incoming.fragment.requireView()
    assertEquals(0.9f, surface.scaleX, 0.00001f)
    val diagonal = BackEventCompat(15f, 60f, 0.5f, BackEventCompat.EDGE_LEFT)
    val atEdge = BackEventCompat(0f, 60f, 0f, BackEventCompat.EDGE_LEFT)
    dispatcher.dispatchOnBackProgressed(diagonal)
    dispatcher.dispatchOnBackProgressed(atEdge)
    assertEquals(1f, surface.scaleX, 0f)
    val lastFrame = frames.last()
    assertTrue("Finger must finish below the starting point", lastFrame.touchOffsetY > 0)
    dispatcher.dispatchOnBackCancelled()
    val frameCount = frames.size
    advanceFrames(6)
    val extraFrames = frames.size - frameCount
    assertEquals("Incoming visibility after 96 ms and $extraFrames extra calls", View.GONE, previousSurface.visibility)
    assertEquals("Interpolator calls after cancellation", 0, extraFrames)
  }

  @Test fun diagonalCancelSettlesAnIncomingSurfaceStillFollowingTheFinger() {
    outgoing.androidBackTransition = Callback.native { input: AndroidBackTransitionInput ->
      frames.add(input)
      val style = AndroidBackTransitionStyle(
        scale = null,
        translateX = null,
        translateY = input.touchOffsetY,
        opacity = null,
        cornerRadius = null,
      )
      AndroidBackTransitionFrame(outgoing = null, incoming = style)
    }
    startSwipe()
    val previousSurface = incoming.fragment.requireView()
    dispatcher.dispatchOnBackProgressed(BackEventCompat(0f, 60f, 0f, BackEventCompat.EDGE_LEFT))
    val initialTranslation = previousSurface.translationY
    assertTrue(initialTranslation > 0f)

    dispatcher.dispatchOnBackCancelled()
    advanceFrames(3)
    assertEquals(View.VISIBLE, previousSurface.visibility)
    assertTrue(previousSurface.translationY < initialTranslation)

    advanceFrames(20)
    assertEquals(View.GONE, previousSurface.visibility)
    assertEquals(0f, previousSurface.translationY, 0f)
  }

  @Test fun finalCardCommitReleasesPlatformBackForTheNextSwipe() {
    // Install the recorder at the root, before AndroidX registers the callback for the next card.
    stack.removeChild(outgoing)
    stack.removeChild(incoming)
    advanceFrames(20)
    val rootInterceptsBack = dispatcher.hasEnabledCallbacks()
    assertEquals(false, rootInterceptsBack)
    val platform = activity.onBackInvokedDispatcher
    val interceptors = mutableSetOf<OnBackInvokedCallback>()
    val recorder = object : OnBackInvokedDispatcher by platform {
      override fun registerOnBackInvokedCallback(priority: Int, callback: OnBackInvokedCallback) {
        platform.registerOnBackInvokedCallback(priority, callback)
        if (priority == OnBackInvokedDispatcher.PRIORITY_DEFAULT) interceptors.add(callback)
      }

      override fun unregisterOnBackInvokedCallback(callback: OnBackInvokedCallback) {
        platform.unregisterOnBackInvokedCallback(callback)
        interceptors.remove(callback)
      }
    }
    dispatcher.setOnBackInvokedDispatcher(recorder)
    val detail = HybridNavigationScreen.constructor()
    detail.androidBackTransition = scaleWithProgress(frames)
    stack.appendChild(detail)
    advanceFrames(60)
    assertEquals("The detail screen handles Back", 1, interceptors.size)

    startSwipe()
    dispatcher.onBackPressed()
    advanceFrames(6)
    val registeredAt96ms = interceptors.size
    advanceFrames(14)
    assertEquals("The final card popped", 1.0, poppedScreens, 0.0)
    assertEquals("Platform callbacks at +320 ms", 0, interceptors.size)
    assertEquals("Platform callbacks at +96 ms, before a second swipe to Home", 0, registeredAt96ms)
  }
}
