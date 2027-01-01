package com.margelo.nitro.navigation

import android.os.Looper
import android.view.View
import android.view.ViewGroup
import androidx.fragment.app.FragmentActivity
import androidx.fragment.app.FragmentContainerView
import com.google.android.material.bottomnavigation.BottomNavigationView
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.renderer.AndroidHost
import com.margelo.nitro.renderer.HybridViewController
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assume.assumeNotNull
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
class TabBarTransitionTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()
  private lateinit var parent: HybridViewController
  private lateinit var tabs: HybridNavigationTabs
  private val bar get() = (tabs.nativeState.view as ViewGroup).getChildAt(1) as BottomNavigationView
  private val setter = HybridNavigationTabs::class.java.methods.find { it.name == "setTabBarHidden" }
  private val screens = mutableListOf<HybridNavigationScreen>()
  private fun idle() = shadowOf(Looper.getMainLooper()).idle()
  @Before fun start() {
    activity.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    controller.setup()
    val host = FragmentContainerView(activity)
    host.id = View.generateViewId()
    activity.setContentView(host)
    AndroidHost.attach(activity) {}
    RuntimeResources.setActive(true)
    parent = HybridViewController()
    activity.supportFragmentManager.beginTransaction().add(host.id, parent.fragment).commitNow()
    tabs = HybridNavigationTabs.constructor()
  }
  @After fun finish() {
    controller.pause(); controller.stop(); controller.destroy()
    AndroidHost.detach(activity, preserve = false)
    RuntimeResources.close()
  }
  private fun append() {
    val screen = HybridNavigationScreen.constructor()
    screen.title = "Destination ${screens.size + 1}"
    screens.add(screen)
    println("append ${screens.size}, barVisibility=${bar.visibility} menu=${bar.menu.size()} max=${bar.maxItemCount}")
    tabs.appendChild(screen)
  }
  private fun mount(n: Int, hidden: Boolean = false) {
    if (hidden) assumeNotNull(setter)
    setter?.invoke(tabs, hidden)
    repeat(n) { append() }
    (parent.fragment.requireView() as ViewGroup).addView(tabs.nativeState.view)
    tabs.attachTo(parent)
    idle()
    assertEquals(if (hidden) View.GONE else View.VISIBLE, bar.visibility)
    assertEquals(if (hidden) 0 else n, bar.menu.size())
  }
  private fun select(n: Int) {
    tabs.selectedIndex = n - 1.0
    idle()
    assertEquals(screens[n-1].fragment, parent.fragment.childFragmentManager.primaryNavigationFragment)
    assertEquals(View.VISIBLE, screens[n-1].fragment.requireView().visibility)
    println("Active destination $n, barVisibility=${bar.visibility}, menu=${bar.menu.size()}")
  }
  @Test fun nativeFourToFive() {
    mount(4); append(); select(5)
    assertEquals(4, bar.selectedItemId)
  }
  @Test fun nativeFiveToSevenInSameCommitAsHide() {
    assumeNotNull(setter)
    mount(5); append(); append(); setter?.invoke(tabs, true); select(7)
  }
  @Test fun nativeFiveToSevenInNextCommitAfterHide() {
    assumeNotNull(setter)
    mount(5); setter?.invoke(tabs, true); idle(); append(); append(); select(7)
  }
  @Test fun customFromStart() {
    mount(7, true); select(6); select(7)
  }
  @Test fun restoreWithUpdatedItems() {
    mount(5, true); select(4)
    screens[3].title = "Changed"
    screens[3].tabBarBadge = "New"
    setter?.invoke(tabs, false); idle()
    assertEquals(3, bar.selectedItemId)
    assertEquals("Changed", bar.menu.getItem(3).title)
    assertEquals("New", bar.getBadge(3)?.text)
    assertEquals(View.VISIBLE, bar.visibility)
    assertEquals(5, bar.menu.size())
    println("Restored native bar selected=${bar.selectedItemId} title=${bar.menu.getItem(3).title}")
  }
}
