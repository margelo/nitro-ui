package com.margelo.nitro.renderer

import android.widget.FrameLayout
import androidx.fragment.app.FragmentActivity
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.navigation.ShadowLayoutNode
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowLayoutNode::class])
class AriaHiddenFalseProbeTest {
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

  @Test fun ariaHiddenFalseKeepsTextImportant() {
    val label = HybridLabel.constructor(null)
    label.text = "Hello"
    val view = label.nativeState.view
    val initialMode = view.importantForAccessibility
    val initialImportant = view.isImportantForAccessibility
    label.ariaHidden = false
    println("PROBE false: initialMode=$initialMode initialImportant=$initialImportant afterMode=${view.importantForAccessibility} afterImportant=${view.isImportantForAccessibility}")
    assertEquals("mode changed by aria-hidden=false", initialMode, view.importantForAccessibility)
    assertTrue("text lost importance after aria-hidden=false", view.isImportantForAccessibility)
  }

  @Test fun hideThenShowRestoresTextImportance() {
    val label = HybridLabel.constructor(null)
    label.text = "Hello"
    val view = label.nativeState.view
    val initialMode = view.importantForAccessibility
    label.ariaHidden = true
    label.ariaHidden = false
    println("PROBE toggle: initialMode=$initialMode afterMode=${view.importantForAccessibility} afterImportant=${view.isImportantForAccessibility}")
    assertTrue("text lost importance after hide/show", view.isImportantForAccessibility)
  }
}
