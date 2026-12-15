package com.margelo.nitro.renderer

import android.os.Bundle
import android.view.View
import android.view.accessibility.AccessibilityNodeInfo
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
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowLayoutNode::class])
class AccessibilityHintTest {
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

  private fun node(view: View): AccessibilityNodeInfo = view.createAccessibilityNodeInfo()

  @Test fun hintReachesNodeInfoAndClears() {
    val container = HybridApplication.createView() as HybridView
    val view = container.nativeState.view
    root.addView(view)
    container.accessibilityHint = "Opens the message"
    assertEquals("Opens the message", container.accessibilityHint)
    assertEquals("Opens the message", node(view).hintText?.toString())
    container.accessibilityHint = null
    assertNull(container.accessibilityHint)
    assertNull("hintText after clearing", node(view).hintText)
    container.accessibilityHint = "Again"
    assertEquals("Again", node(view).hintText?.toString())
  }

  @Test fun nullHintOnFreshViewKeepsDefaultDelegate() {
    val container = HybridApplication.createView() as HybridView
    val view = container.nativeState.view
    val before = view.accessibilityDelegate
    container.accessibilityHint = null
    assertSame(before, view.accessibilityDelegate)
    assertNull(container.accessibilityHint)
  }

  @Test fun wrapsExistingDelegate() {
    val container = HybridApplication.createView() as HybridView
    val view = container.nativeState.view
    root.addView(view)
    var actions = 0
    val customAction = 0x7f000001
    val original = object : AccessibilityDelegateCompat() {
      override fun onInitializeAccessibilityNodeInfo(host: View, info: AccessibilityNodeInfoCompat) {
        super.onInitializeAccessibilityNodeInfo(host, info)
        info.roleDescription = "custom role"
        info.isHeading = true
      }
      override fun performAccessibilityAction(host: View, action: Int, args: Bundle?): Boolean {
        if (action == customAction) { actions++; return true }
        return super.performAccessibilityAction(host, action, args)
      }
    }
    ViewCompat.setAccessibilityDelegate(view, original)
    container.accessibilityHint = "Hint"
    val info = node(view)
    assertEquals("Hint", info.hintText?.toString())
    assertTrue("original heading kept", info.isHeading)
    assertEquals("custom role", AccessibilityNodeInfoCompat.wrap(info).roleDescription?.toString())
    assertTrue(view.performAccessibilityAction(customAction, null))
    assertEquals(1, actions)
  }

  @Test fun labelKeepsTextLabelAndFocus() {
    val label = HybridLabel.constructor(null)
    label.text = "Lunch on Friday?"
    label.ariaLabel = "Lunch"
    label.accessible = true
    label.accessibilityHint = "Opens the message"
    val view = label.nativeState.view
    root.addView(view)
    val info = node(view)
    assertEquals("Opens the message", info.hintText?.toString())
    assertEquals("Lunch", info.contentDescription?.toString())
    assertEquals("Lunch on Friday?", info.text?.toString())
    assertTrue(info.isScreenReaderFocusable)
  }

  @Test fun textInputPlaceholderInteraction() {
    val input = HybridTextInput.create(false)
    val view = input.nativeState.view
    root.addView(view)
    input.placeholder = "Search"
    println("HINTPROBE placeholder-only hintText=" + node(view).hintText)
    input.accessibilityHint = "Filters the list"
    println("HINTPROBE placeholder+hint hintText=" + node(view).hintText)
    input.accessibilityHint = null
    val cleared = node(view).hintText
    println("HINTPROBE after-clear hintText=" + cleared)
    assertEquals("Search", cleared?.toString())
  }
}
