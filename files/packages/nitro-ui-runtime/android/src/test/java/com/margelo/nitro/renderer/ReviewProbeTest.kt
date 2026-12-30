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
    println("PROBE $label bounds=${v.left},${v.top},${v.width}x${v.height} measured=${v.measuredWidth}x${v.measuredHeight} laidOut=${v.isLaidOut} requested=${v.isLayoutRequested} frame=${h.getFrame()} child=${c.width}x${c.height}")
  }

  private fun guard(label: String, block: () -> Unit) {
    try { block() } catch (e: Throwable) { println("PROBE $label THREW ${e.javaClass.simpleName}: ${e.message}") }
  }

  @Test fun p1ParentReframedAfterAttachBeforeTraversal() = guard("p1") {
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
  }

  @Test fun p2ReattachedThenParentReframedBeforeTraversal() = guard("p2") {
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
    describe("p2.detachedAfterSetFrame", container, child)
    root.addView(screen.nativeState.view)
    screen.setFrame(Frame(0.0, 0.0, 420.0, 600.0))
    describe("p2.afterParentSetFrame", container, child)
    runLayoutPass()
    describe("p2.afterTraversal", container, child)
  }

  // Outer Nitro parent already attached and laid out; a detached subtree is appended into it.
  @Test fun p3SubtreeAppendedIntoAttachedParent() = guard("p3") {
    val outer = HybridView(ViewState(NitroViewGroup(activity)))
    root.addView(outer.nativeState.view)
    outer.setFrame(Frame(0.0, 0.0, 400.0, 800.0))
    runLayoutPass()
    val screen = HybridView(ViewState(NitroViewGroup(activity)))
    val container = FrameLayout(activity)
    container.addView(View(activity))
    val child = HybridView(ViewState(container))
    screen.appendChild(child)
    screen.setFrame(Frame(0.0, 0.0, 400.0, 600.0))
    child.setFrame(Frame(10.0, 20.0, 100.0, 50.0))
    outer.appendChild(screen)
    describe("p3.afterAppend", container, child)
    outer.setFrame(Frame(0.0, 0.0, 400.0, 820.0))
    describe("p3.afterOuterSetFrame", container, child)
    screen.setFrame(Frame(0.0, 0.0, 400.0, 610.0))
    describe("p3.afterScreenSetFrame", container, child)
    runLayoutPass()
    describe("p3.afterTraversal", container, child)
  }
}
