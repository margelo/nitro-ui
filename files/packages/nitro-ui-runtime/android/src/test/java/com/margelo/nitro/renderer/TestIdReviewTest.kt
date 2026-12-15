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
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowLayoutNode::class])
class TestIdReviewTest {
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

  @Test fun nullTestIdInstallsNoDelegate() {
    val hybrid = HybridApplication.createView() as HybridView
    val view = hybrid.nativeState.view
    hybrid.testID = null
    assertFalse("null testID must not install a delegate", ViewCompat.hasAccessibilityDelegate(view))
  }

  @Test fun testIdLeavesAccessibilityImportanceUnchanged() {
    val hybrid = HybridApplication.createView() as HybridView
    val view = hybrid.nativeState.view
    root.addView(view)
    val before = view.importantForAccessibility
    hybrid.testID = "profile"
    val after = view.importantForAccessibility
    println("REVIEW importantForAccessibility before=$before afterSet=$after")
    assertEquals("importantForAccessibility changed by setting testID", before, after)
  }

  @Test fun clearingTestIdRestoresAccessibilityImportance() {
    val hybrid = HybridApplication.createView() as HybridView
    val view = hybrid.nativeState.view
    root.addView(view)
    val before = view.importantForAccessibility
    hybrid.testID = "profile"
    hybrid.testID = null
    val after = view.importantForAccessibility
    println("REVIEW importantForAccessibility before=$before afterClear=$after")
    assertEquals("importantForAccessibility after clearing testID", before, after)
  }

  @Test fun textInputReportsTestId() {
    val input = HybridApplication.createTextInput(false) as HybridTextInput
    input.testID = "email"
    val node = AccessibilityNodeInfoCompat.wrap(input.nativeState.view.createAccessibilityNodeInfo())
    assertEquals("email", node.viewIdResourceName)
  }
}
