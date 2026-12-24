package com.margelo.nitro.renderer

import android.view.View
import android.widget.FrameLayout
import androidx.core.view.AccessibilityDelegateCompat
import androidx.core.view.ViewCompat
import androidx.core.view.accessibility.AccessibilityNodeInfoCompat
import androidx.fragment.app.FragmentActivity
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.navigation.ShadowLayoutNode
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** What UI Automator, Maestro and Appium read as a view's resource ID. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowLayoutNode::class])
class TestIdTest {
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

  private fun node(view: View) = AccessibilityNodeInfoCompat.wrap(view.createAccessibilityNodeInfo())

  @Test fun `testID is the node's resource ID until it is cleared`() {
    val hybrid = createView()
    val view = hybrid.nativeState.view
    assertNull(node(view).viewIdResourceName)

    hybrid.testID = "profile"
    assertEquals("profile", hybrid.testID)
    assertEquals("profile", node(view).viewIdResourceName)

    hybrid.testID = "account"
    assertEquals("account", node(view).viewIdResourceName)

    hybrid.testID = null
    assertNull(hybrid.testID)
    assertNull(node(view).viewIdResourceName)
  }

  @Test fun `testID keeps the accessibility delegate the view already had`() {
    val hybrid = createView()
    val view = hybrid.nativeState.view
    ViewCompat.setAccessibilityDelegate(view, object : AccessibilityDelegateCompat() {
      override fun onInitializeAccessibilityNodeInfo(host: View, info: AccessibilityNodeInfoCompat) {
        super.onInitializeAccessibilityNodeInfo(host, info)
        info.hintText = "From the view"
      }
    })

    hybrid.testID = "profile"
    assertEquals("profile", node(view).viewIdResourceName)
    assertEquals("From the view", node(view).hintText)
  }
}

private fun createView() = HybridApplication.createView() as HybridView
