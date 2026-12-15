package com.margelo.nitro.renderer

import android.view.View
import android.widget.FrameLayout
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

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowLayoutNode::class])
class AriaHiddenProbeTest {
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

  @Test fun hiddenContainerHidesChildLabel() {
    val container = HybridApplication.createView() as HybridView
    val label = HybridLabel.constructor(null)
    label.text = "Additional content line 1"
    container.appendChild(label)
    val view = container.nativeState.view
    val child = label.nativeState.view
    println("PROBE child parent chain contains container: " + generateSequence(child.parent) { it.parent }.any { it === view })
    assertTrue(child.isImportantForAccessibility)

    container.ariaHidden = true
    assertEquals(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS, view.importantForAccessibility)
    assertFalse("child of hidden container must not be important", child.isImportantForAccessibility)

    container.ariaHidden = false
    assertEquals(View.IMPORTANT_FOR_ACCESSIBILITY_AUTO, view.importantForAccessibility)
    assertTrue(child.isImportantForAccessibility)
  }

  @Test fun accessibleContainerReturnsToYes() {
    val container = HybridApplication.createView() as HybridView
    val view = container.nativeState.view
    container.accessible = true
    container.ariaHidden = true
    assertEquals(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS, view.importantForAccessibility)
    container.ariaHidden = false
    assertEquals(View.IMPORTANT_FOR_ACCESSIBILITY_YES, view.importantForAccessibility)
    assertTrue(view.isImportantForAccessibility)
  }

  @Test fun labelWithAccessibleUnsetReturnsToImportant() {
    val label = HybridLabel.constructor(null)
    label.text = "Decoration"
    val view = label.nativeState.view
    label.ariaHidden = true
    assertFalse(view.isImportantForAccessibility)
    assertTrue(label.ariaHidden)
    label.ariaHidden = false
    assertEquals(View.IMPORTANT_FOR_ACCESSIBILITY_AUTO, view.importantForAccessibility)
    assertTrue(view.isImportantForAccessibility)
    assertTrue(label.accessible)
  }
}
