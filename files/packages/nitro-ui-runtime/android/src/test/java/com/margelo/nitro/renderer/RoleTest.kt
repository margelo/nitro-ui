package com.margelo.nitro.renderer

import android.widget.FrameLayout
import androidx.core.view.ViewCompat
import androidx.core.view.accessibility.AccessibilityNodeInfoCompat
import androidx.fragment.app.FragmentActivity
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
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowLayoutNode::class])
class RoleTest {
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

  private fun label(text: String): HybridLabel {
    val label = HybridLabel.constructor(null)
    label.text = text
    root.addView(label.nativeState.view)
    return label
  }

  private fun node(view: android.view.View): AccessibilityNodeInfoCompat =
    AccessibilityNodeInfoCompat.wrap(view.createAccessibilityNodeInfo())

  @Test fun buttonReportsButtonClassAndClearingRestoresOriginalClass() {
    val label = label("Archive")
    val view = label.nativeState.view
    val before = node(view).className?.toString()
    label.role = AccessibilityRole.BUTTON
    assertEquals(AccessibilityRole.BUTTON, label.role)
    assertEquals("android.widget.Button", node(view).className?.toString())
    label.role = null
    assertNull(label.role)
    assertEquals(before, node(view).className?.toString())
    println("ROLE_BUTTON_OK before=$before")
  }

  @Test fun headingMarksHeadingAndSwitchingRoleClearsIt() {
    val label = label("Inbox")
    val view = label.nativeState.view
    val before = node(view).className?.toString()
    assertFalse(node(view).isHeading)
    label.role = AccessibilityRole.HEADING
    val heading = node(view)
    assertTrue("heading role should set isHeading", heading.isHeading)
    assertEquals(before, heading.className?.toString())
    label.role = AccessibilityRole.BUTTON
    val button = node(view)
    assertFalse("button after heading should not stay a heading", button.isHeading)
    assertEquals("android.widget.Button", button.className?.toString())
    label.role = null
    assertFalse(node(view).isHeading)
    println("ROLE_HEADING_OK")
  }

  @Test fun linkAndTabSetRoleDescriptionAndSwitchReplacesIt() {
    val label = label("Terms")
    val view = label.nativeState.view
    label.role = AccessibilityRole.LINK
    assertEquals("link", node(view).roleDescription?.toString())
    label.role = AccessibilityRole.TAB
    assertEquals("tab", node(view).roleDescription?.toString())
    label.role = AccessibilityRole.SWITCH
    val sw = node(view)
    assertNull("switch should not keep the tab role description", sw.roleDescription)
    assertEquals("android.widget.Switch", sw.className?.toString())
    label.role = null
    assertNull(node(view).roleDescription)
    println("ROLE_LINK_TAB_OK")
  }

  @Test fun alertIsAssertiveLiveRegionUntilRoleChanges() {
    val label = label("Saved")
    val view = label.nativeState.view
    val before = node(view).className?.toString()
    label.role = AccessibilityRole.ALERT
    assertEquals(ViewCompat.ACCESSIBILITY_LIVE_REGION_ASSERTIVE, ViewCompat.getAccessibilityLiveRegion(view))
    assertEquals(before, node(view).className?.toString())
    label.role = AccessibilityRole.BUTTON
    assertEquals(ViewCompat.ACCESSIBILITY_LIVE_REGION_NONE, ViewCompat.getAccessibilityLiveRegion(view))
    label.role = AccessibilityRole.ALERT
    label.role = null
    assertEquals(ViewCompat.ACCESSIBILITY_LIVE_REGION_NONE, ViewCompat.getAccessibilityLiveRegion(view))
    println("ROLE_ALERT_OK")
  }

  @Test fun clearingRoleKeepsHint() {
    val label = label("Archive")
    val view = label.nativeState.view
    label.accessibilityHint = "Archives the message"
    label.role = AccessibilityRole.HEADING
    label.role = null
    val info = node(view)
    assertEquals("Archives the message", info.hintText?.toString())
    assertFalse(info.isHeading)
    assertEquals("Archives the message", label.accessibilityHint)
    println("ROLE_HINT_OK")
  }

  @Test fun containerCheckboxAndUnmappedMenu() {
    val container = HybridApplication.createView() as HybridView
    val view = container.nativeState.view
    root.addView(view)
    val before = node(view).className?.toString()
    container.role = AccessibilityRole.CHECKBOX
    assertEquals("android.widget.CheckBox", node(view).className?.toString())
    container.role = AccessibilityRole.MENU
    assertEquals(before, node(view).className?.toString())
    assertEquals(AccessibilityRole.MENU, container.role)
    container.role = null
    assertEquals(before, node(view).className?.toString())
    println("ROLE_CONTAINER_OK before=$before")
  }
}
