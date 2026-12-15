package com.margelo.nitro.renderer

import android.view.View
import android.widget.FrameLayout
import androidx.core.view.ViewCompat
import androidx.fragment.app.FragmentActivity
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.navigation.ShadowLayoutNode
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** What the accessibility props leave on the Android views that TalkBack reads. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowLayoutNode::class])
class AccessibilityTest {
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

  @Test fun `accessible false hides a text from screen readers`() {
    val label = HybridLabel.constructor(null)
    label.text = "Decoration"
    val view = label.nativeState.view
    assertTrue(label.accessible)
    assertTrue(view.isImportantForAccessibility)

    label.accessible = false
    assertFalse(label.accessible)
    assertFalse(view.isImportantForAccessibility)

    label.accessible = true
    assertTrue(view.isImportantForAccessibility)
    assertTrue(ViewCompat.isScreenReaderFocusable(view))
  }

  @Test fun `accessible false leaves a container's children to screen readers`() {
    val container = createView()
    val label = HybridLabel.constructor(null)
    label.text = "Content"
    container.appendChild(label)
    val view = container.nativeState.view

    container.accessible = true
    assertEquals(View.IMPORTANT_FOR_ACCESSIBILITY_YES, view.importantForAccessibility)
    container.accessible = false
    assertEquals(View.IMPORTANT_FOR_ACCESSIBILITY_AUTO, view.importantForAccessibility)
    assertTrue(label.nativeState.view.isImportantForAccessibility)
  }

  @Test fun `clearing aria-hidden returns to what accessible asked for`() {
    val label = HybridLabel.constructor(null)
    label.text = "Decoration"
    val view = label.nativeState.view

    label.accessible = false
    label.ariaHidden = true
    assertEquals(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS, view.importantForAccessibility)
    label.accessible = true
    assertEquals(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS, view.importantForAccessibility)
    label.accessible = false
    label.ariaHidden = false
    assertEquals(View.IMPORTANT_FOR_ACCESSIBILITY_NO, view.importantForAccessibility)
  }
}

private fun createView() = HybridApplication.createView() as HybridView
