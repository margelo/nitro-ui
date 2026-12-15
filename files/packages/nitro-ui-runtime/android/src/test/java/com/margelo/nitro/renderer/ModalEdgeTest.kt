package com.margelo.nitro.renderer

import android.view.View
import android.widget.FrameLayout
import androidx.core.view.ViewCompat
import androidx.fragment.app.FragmentActivity
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.navigation.ShadowLayoutNode
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowLayoutNode::class])
class ModalEdgeTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()
  private val root = FrameLayout(activity)
  private val HIDE = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS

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

  private fun imp(v: HybridView) = v.nativeState.view.importantForAccessibility
  private fun pane(v: HybridView) = ViewCompat.getAccessibilityPaneTitle(v.nativeState.view)?.toString()

  @Test fun initialMountHidesSiblingsOnAttachAndRestoresOnDetach() {
    val container = newModalTestView()
    val content = newModalTestView()
    content.accessible = true
    container.appendChild(content)
    val modal = newModalTestView()
    modal.ariaLabel = "Dialog"
    modal.ariaModal = true
    container.appendChild(modal)
    assertEquals("before attach content importance", View.IMPORTANT_FOR_ACCESSIBILITY_YES, imp(content))
    root.addView(container.nativeState.view)
    println("MODAL_EDGE initial: content=${imp(content)} modal=${imp(modal)} pane=${pane(modal)}")
    assertEquals("after attach content importance", HIDE, imp(content))
    assertEquals("pane title after attach", "Dialog", pane(modal))
    root.removeView(container.nativeState.view)
    assertEquals("after detach content importance", View.IMPORTANT_FOR_ACCESSIBILITY_YES, imp(content))
    assertEquals("pane title after detach", null, pane(modal))
  }

  @Test fun twoModalsMountedTogetherLeaveOneReachable() {
    val container = newModalTestView()
    val content = newModalTestView()
    container.appendChild(content)
    val first = newModalTestView()
    first.ariaModal = true
    container.appendChild(first)
    val second = newModalTestView()
    second.ariaModal = true
    container.appendChild(second)
    root.addView(container.nativeState.view)
    println("MODAL_EDGE two-at-mount: content=${imp(content)} first=${imp(first)} second=${imp(second)}")
    assertEquals("content importance", HIDE, imp(content))
    assertNotEquals(
      "Both modals hidden: first=${imp(first)} second=${imp(second)}; the last modal should stay reachable",
      HIDE, imp(second),
    )
  }

  @Test fun paneTitleFollowsLabelChangeWhileShown() {
    val container = newModalTestView()
    val content = newModalTestView()
    container.appendChild(content)
    root.addView(container.nativeState.view)
    val modal = newModalTestView()
    modal.ariaLabel = "Delete message?"
    modal.ariaModal = true
    container.appendChild(modal)
    assertEquals("Delete message?", pane(modal))
    modal.ariaLabel = "Deleting"
    println("MODAL_EDGE label-change: pane=${pane(modal)} label=${modal.ariaLabel}")
    assertEquals("pane title after label change", "Deleting", pane(modal))
  }
}

private fun newModalTestView() = HybridApplication.createView() as HybridView
