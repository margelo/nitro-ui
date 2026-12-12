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

// Compiles on base and head (does not reference placesChildrenFromFrames).
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowLayoutNode::class])
@LooperMode(LooperMode.Mode.PAUSED)
class LayoutPassCrossCheckTest {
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

  private fun createView(group: NitroViewGroup = NitroViewGroup(activity)): HybridView = HybridView(ViewState(group))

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

  @Test fun xPlainSkips() {
    val child = mountAndResizeChild(createView())
    assertFalse("plain: isLayoutRequested", child.nativeState.view.isLayoutRequested)
  }

  @Test fun xMaskedSkips() {
    val child = mountAndResizeChild(HybridMaskedView.constructor())
    assertFalse("masked: isLayoutRequested", child.nativeState.view.isLayoutRequested)
  }

  @Test fun xSharedElementSkips() {
    val child = mountAndResizeChild(HybridNavigationSharedElement.constructor())
    assertFalse("shared: isLayoutRequested", child.nativeState.view.isLayoutRequested)
  }

  @Test fun xDefaultSubclassRequests() {
    class CustomLayoutGroup(context: Context) : NitroViewGroup(context)
    val child = mountAndResizeChild(createView(CustomLayoutGroup(activity)))
    assertTrue("subclass: isLayoutRequested", child.nativeState.view.isLayoutRequested)
  }

  @Test fun xMoveOnlyUnderMaskedSkips() {
    val parent = HybridMaskedView.constructor()
    val child = createView()
    parent.nativeState.appendChild(child)
    root.addView(parent.nativeState.view)
    parent.nativeState.setFrame(Frame(0.0, 0.0, 200.0, 200.0))
    child.setFrame(Frame(0.0, 0.0, 100.0, 40.0))
    shadowOf(Looper.getMainLooper()).idle()
    child.setFrame(Frame(10.0, 20.0, 100.0, 40.0))
    assertFalse("masked move: isLayoutRequested", child.nativeState.view.isLayoutRequested)
  }

  @Test fun xNativeHostRequests() {
    val host = FrameLayout(activity)
    val child = createView()
    host.addView(child.nativeState.view)
    root.addView(host)
    child.setFrame(Frame(0.0, 0.0, 100.0, 40.0))
    shadowOf(Looper.getMainLooper()).idle()
    child.setFrame(Frame(0.0, 0.0, 120.0, 40.0))
    assertTrue("host: isLayoutRequested", child.nativeState.view.isLayoutRequested)
  }
}
