package com.margelo.nitro.navigation

import android.app.Dialog
import android.os.Looper
import android.view.View
import android.view.ViewGroup
import androidx.fragment.app.FragmentActivity
import androidx.fragment.app.FragmentContainerView
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.renderer.AndroidHost
import com.margelo.nitro.renderer.HybridViewController
import org.junit.After
import org.junit.Assert.assertEquals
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

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowLayoutNode::class])
@LooperMode(LooperMode.Mode.PAUSED)
class ReviewUnmountTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()
  private lateinit var parent: HybridViewController

  private val fragments get() = parent.fragment.childFragmentManager.fragments

  private class SheetStack(val stack: HybridNavigationStack, val modal: HybridNavigationScreen, val sheet: ModalSheet, val dialog: Dialog)

  @Before fun startActivity() {
    activity.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    controller.setup()
    val host = FragmentContainerView(activity)
    host.id = View.generateViewId()
    activity.setContentView(host)
    AndroidHost.attach(activity) {}
    RuntimeResources.setActive(true)
    parent = HybridViewController()
    activity.supportFragmentManager.beginTransaction().add(host.id, parent.fragment).commitNow()
  }

  @After fun destroyActivity() {
    controller.pause()
    controller.stop()
    controller.destroy()
    AndroidHost.detach(activity, preserve = false)
    RuntimeResources.close()
  }

  private fun idle() = shadowOf(Looper.getMainLooper()).idle()

  private fun inBackground(change: () -> Unit) {
    controller.pause()
    controller.stop()
    change()
    idle()
    controller.start()
    controller.resume()
    idle()
  }

  private fun mountStack(vararg screens: HybridNavigationScreen): HybridNavigationStack {
    val stack = HybridNavigationStack.constructor()
    (parent.fragment.requireView() as ViewGroup).addView(stack.nativeState.view)
    for (screen in screens) stack.appendChild(screen)
    stack.attachTo(parent)
    idle()
    return stack
  }

  private fun openSheetStack(): SheetStack {
    val modal = HybridNavigationScreen.constructor()
    modal.presentation = ScreenPresentation.MODAL
    val stack = mountStack(HybridNavigationScreen.constructor(), modal)
    val sheet = fragments.filterIsInstance<ModalSheet>().single()
    val dialog = sheet.requireDialog()
    assertTrue("precondition: sheet dialog showing", dialog.isShowing)
    return SheetStack(stack, modal, sheet, dialog)
  }

  @Test fun foregroundUnmountWithSheetClosesEverything() {
    val s = openSheetStack()
    s.stack.removeFromParent()
    idle()
    assertEquals("fragments left after foreground unmount", 0, fragments.size)
    assertFalse("sheet still added", s.sheet.isAdded)
    assertFalse("sheet dialog still showing", s.dialog.isShowing)
  }

  @Test fun backgroundUnmountWithSheetLeavesNoDialogOnReturn() {
    val s = openSheetStack()
    inBackground { s.stack.removeFromParent() }
    assertEquals("fragments left after background unmount", 0, fragments.size)
    assertFalse("sheet still added", s.sheet.isAdded)
    assertFalse("sheet dialog still showing on return", s.dialog.isShowing)
  }

  @Test fun backgroundUnmountAfterReactDroppedTheSheetScreen() {
    val s = openSheetStack()
    inBackground {
      s.stack.removeChild(s.modal)
      s.stack.removeFromParent()
    }
    assertEquals("fragments left", 0, fragments.size)
    assertFalse("sheet dialog still showing on return", s.dialog.isShowing)
  }

  @Test fun backgroundUnmountRemovesACardReactDroppedEarlier() {
    val second = HybridNavigationScreen.constructor()
    val stack = mountStack(HybridNavigationScreen.constructor(), second)
    assertEquals("precondition", 2, fragments.size)
    inBackground {
      stack.removeChild(second)
      stack.removeFromParent()
    }
    assertEquals("fragments left", 0, fragments.size)
  }
}
