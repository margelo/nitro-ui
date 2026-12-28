package com.margelo.nitro.renderer

import android.content.Context
import android.os.Looper
import android.widget.FrameLayout
import androidx.fragment.app.FragmentActivity
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.navigation.HybridNavigationSharedElement
import com.margelo.nitro.navigation.ShadowLayoutNode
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

// The frames come from the test instead of the native layout engine.
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowLayoutNode::class])
@LooperMode(LooperMode.Mode.PAUSED)
class ViewStateLayoutPassTest {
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

  private fun createView(group: NitroViewGroup = NitroViewGroup(activity)): HybridView {
    return HybridView(ViewState(group))
  }

  private fun mountAndResizeChild(parent: NativeView): HybridView {
    val child = createView()
    parent.nativeState.appendChild(child)
    root.addView(parent.nativeState.view)
    parent.nativeState.setFrame(Frame(0.0, 0.0, 200.0, 200.0))
    child.setFrame(Frame(0.0, 0.0, 100.0, 40.0))
    shadowOf(Looper.getMainLooper()).idle()
    assertFalse("Expected initial layout pass to settle", child.nativeState.view.isLayoutRequested)
    child.setFrame(Frame(0.0, 0.0, 120.0, 40.0))
    return child
  }

  @Test fun plainNitroViewGroupSkipsLayoutPassOnChildResize() {
    val child = mountAndResizeChild(createView())
    assertFalse(child.nativeState.view.isLayoutRequested)
  }

  @Test fun maskedViewSkipsLayoutPassOnChildResize() {
    val child = mountAndResizeChild(HybridMaskedView.constructor())
    assertFalse(child.nativeState.view.isLayoutRequested)
  }

  @Test fun sharedElementViewSkipsLayoutPassOnChildResize() {
    val child = mountAndResizeChild(HybridNavigationSharedElement.constructor())
    assertFalse(child.nativeState.view.isLayoutRequested)
  }

  @Test fun subclassSkipsLayoutPassOnChildResize() {
    class DrawingOnlyGroup(context: Context) : NitroViewGroup(context)
    val child = mountAndResizeChild(createView(DrawingOnlyGroup(activity)))
    assertFalse(child.nativeState.view.isLayoutRequested)
  }

  @Test fun subclassThatAsksForItRequestsLayoutPassOnChildResize() {
    class ChildFrameReadingGroup(context: Context) : NitroViewGroup(context) {
      override val needsLayoutOnChildFrameChange: Boolean get() = true
    }
    val child = mountAndResizeChild(createView(ChildFrameReadingGroup(activity)))
    assertTrue(child.nativeState.view.isLayoutRequested)
  }

  @Test fun nativeHostRequestsLayoutPassOnChildResize() {
    val host = FrameLayout(activity)
    val child = createView()
    host.addView(child.nativeState.view)
    root.addView(host)
    child.setFrame(Frame(0.0, 0.0, 100.0, 40.0))
    shadowOf(Looper.getMainLooper()).idle()
    assertFalse("Expected initial layout pass to settle", child.nativeState.view.isLayoutRequested)
    child.setFrame(Frame(0.0, 0.0, 120.0, 40.0))
    assertTrue(child.nativeState.view.isLayoutRequested)
  }
}
