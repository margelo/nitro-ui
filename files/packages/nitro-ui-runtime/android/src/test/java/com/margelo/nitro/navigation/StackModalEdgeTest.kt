package com.margelo.nitro.navigation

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
class StackModalEdgeTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()
  private lateinit var parent: HybridViewController
  private lateinit var stack: HybridNavigationStack

  private val openSheets
    get() = parent.fragment.childFragmentManager.fragments.filterIsInstance<ModalSheet>().filter { it.isAdded }.map { it.screen }

  @Before fun mount() {
    activity.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    controller.setup()
    val host = FragmentContainerView(activity)
    host.id = View.generateViewId()
    activity.setContentView(host)
    AndroidHost.attach(activity) {}
    RuntimeResources.setActive(true)
    parent = HybridViewController()
    stack = HybridNavigationStack.constructor()
    parent.fragment.content = stack.nativeState.view
    activity.supportFragmentManager.beginTransaction().add(host.id, parent.fragment).commitNow()
  }

  @After fun unmount() {
    controller.pause()
    controller.stop()
    controller.destroy()
    AndroidHost.detach(activity, preserve = false)
    RuntimeResources.close()
  }

  private fun card() = HybridNavigationScreen.constructor()
  private fun modal() = HybridNavigationScreen.constructor().apply { presentation = ScreenPresentation.MODAL }
  private fun idle() = shadowOf(Looper.getMainLooper()).idle()

  private fun assertShown(screen: HybridNavigationScreen) {
    val view = screen.fragment.requireView()
    assertTrue("The screen must be in the stack", view.parent === stack.nativeState.view)
    assertEquals(View.VISIBLE, view.visibility)
  }

  private fun visibleCards(): Int {
    val content = stack.nativeState.view as ViewGroup
    return (0 until content.childCount).count { content.getChildAt(it).visibility == View.VISIBLE }
  }

  // (a) The sheet's child transaction is still pending when React replaces every screen.
  @Test fun replacingInTheSameFrameTheSheetOpenedShowsTheNewScreen() {
    val home = card()
    val settings = modal()
    stack.appendChild(home)
    stack.attachTo(parent)
    idle()
    stack.appendChild(settings)
    val login = card()
    stack.removeChild(home)
    stack.removeChild(settings)
    stack.appendChild(login)
    idle()
    assertShown(login)
    assertEquals(emptyList<HybridNavigationScreen>(), openSheets)
  }

  // (b) The screen that moved up from a modal becomes a modal again once a card is inserted before it.
  @Test fun promotedModalReturnsToASheetWhenACardIsInsertedBeforeIt() {
    val home = card()
    val settings = modal()
    stack.appendChild(home)
    stack.appendChild(settings)
    stack.attachTo(parent)
    idle()
    stack.removeChild(home)
    idle()
    assertShown(settings)
    assertEquals(emptyList<HybridNavigationScreen>(), openSheets)
    val login = card()
    stack.insertBefore(login, settings)
    idle()
    assertShown(login)
    assertEquals(listOf(settings), openSheets)
    assertFalse("The sheet's screen must leave the stack", settings.fragment.view?.parent === stack.nativeState.view)
  }

  // (c) Once the first card is gone, the screen that moved up is the only visible card.
  @Test fun removingTheFirstCardLeavesOnlyThePromotedScreenVisible() {
    val home = card()
    val settings = modal()
    stack.appendChild(home)
    stack.appendChild(settings)
    stack.attachTo(parent)
    idle()
    stack.removeChild(home)
    idle()
    assertFalse("The old first card must be removed", home.fragment.isAdded)
    assertShown(settings)
    assertEquals(1, visibleCards())
  }
}
