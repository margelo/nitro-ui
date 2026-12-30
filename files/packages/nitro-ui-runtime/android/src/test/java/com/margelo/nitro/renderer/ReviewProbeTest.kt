package com.margelo.nitro.renderer

import android.os.Looper
import android.view.View
import android.view.ViewGroup
import android.widget.DatePicker
import android.widget.FrameLayout
import android.widget.LinearLayout
import androidx.fragment.app.FragmentActivity
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.navigation.ShadowLayoutNode
import org.junit.After
import org.junit.Assert.assertEquals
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
class ReviewProbeTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()
  private val root = FrameLayout(activity)

  @Before fun attachHost() {
    activity.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    controller.setup()
    activity.setContentView(root)
    AndroidHost.attach(activity) {}
    RuntimeResources.setActive(true)
  }

  @After fun detachHost() {
    controller.pause()
    controller.stop()
    controller.destroy()
    AndroidHost.detach(activity, preserve = false)
    RuntimeResources.close()
  }

  private fun runLayoutPass() = shadowOf(Looper.getMainLooper()).idle()

  private fun describe(label: String, v: View, h: HybridView) {
    val c = (v as ViewGroup).getChildAt(0)
    println("PROBE $label density=${v.resources.displayMetrics.density} bounds=${v.left},${v.top},${v.width}x${v.height} measured=${v.measuredWidth}x${v.measuredHeight} laidOut=${v.isLaidOut} requested=${v.isLayoutRequested} frame=${h.getFrame()} child=${c.width}x${c.height}")
  }

  @Test fun parentReframedAfterAttachBeforeTraversal() {
    val screen = HybridView(ViewState(NitroViewGroup(activity)))
    val container = LinearLayout(activity)
    container.addView(DatePicker(activity))
    val calendar = HybridView(ViewState(container))
    screen.appendChild(calendar)
    screen.setFrame(Frame(0.0, 0.0, 400.0, 600.0))
    calendar.setFrame(Frame(10.0, 20.0, 380.0, 500.0))
    root.addView(screen.nativeState.view)
    screen.setFrame(Frame(0.0, 0.0, 400.0, 700.0))
    describe("p1.afterParentSetFrame", container, calendar)
    runLayoutPass()
    describe("p1.afterTraversal", container, calendar)
    assertEquals(Frame(10.0, 20.0, 380.0, 500.0), calendar.getFrame())
    assertEquals(380, container.width)
    assertEquals(500, container.height)
  }

  @Test fun reattachedThenParentReframedBeforeTraversal() {
    val screen = HybridView(ViewState(NitroViewGroup(activity)))
    val container = FrameLayout(activity)
    container.addView(View(activity))
    val child = HybridView(ViewState(container))
    screen.appendChild(child)
    screen.setFrame(Frame(0.0, 0.0, 400.0, 600.0))
    child.setFrame(Frame(10.0, 20.0, 100.0, 50.0))
    root.addView(screen.nativeState.view)
    runLayoutPass()
    describe("p2.first", container, child)
    root.removeView(screen.nativeState.view)
    child.setFrame(Frame(30.0, 40.0, 200.0, 80.0))
    root.addView(screen.nativeState.view)
    screen.setFrame(Frame(0.0, 0.0, 420.0, 600.0))
    describe("p2.afterParentSetFrame", container, child)
    runLayoutPass()
    describe("p2.afterTraversal", container, child)
    assertEquals(30, container.left)
    assertEquals(40, container.top)
    assertEquals(200, container.width)
    assertEquals(80, container.height)
    assertEquals(200, container.getChildAt(0).width)
  }

  // Control: a container that lays out detached, same sequence.
  @Test fun controlLaysOutDetached() {
    val screen = HybridView(ViewState(NitroViewGroup(activity)))
    val container = FrameLayout(activity)
    container.addView(View(activity))
    val child = HybridView(ViewState(container, laysOutDetached = true))
    screen.appendChild(child)
    screen.setFrame(Frame(0.0, 0.0, 400.0, 600.0))
    child.setFrame(Frame(10.0, 20.0, 100.0, 50.0))
    root.addView(screen.nativeState.view)
    screen.setFrame(Frame(0.0, 0.0, 400.0, 700.0))
    runLayoutPass()
    describe("ctrl.afterTraversal", container, child)
    assertEquals(100, container.width)
  }
}
