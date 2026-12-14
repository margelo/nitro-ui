package com.margelo.nitro.navigation

import android.graphics.Bitmap
import android.graphics.drawable.Drawable
import android.graphics.drawable.StateListDrawable
import android.view.View
import android.view.ViewGroup
import androidx.core.view.children
import androidx.fragment.app.FragmentActivity
import androidx.fragment.app.FragmentContainerView
import com.google.android.material.bottomnavigation.BottomNavigationView
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.renderer.AndroidHost
import com.margelo.nitro.renderer.HybridImage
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
class NavigationTabsTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()

  @Before fun attachHost() {
    activity.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    controller.setup()
    val host = FragmentContainerView(activity)
    host.id = View.generateViewId()
    activity.setContentView(host)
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

  private fun bar(tabs: HybridNavigationTabs): BottomNavigationView {
    val container = tabs.nativeState.view as ViewGroup
    return container.children.filterIsInstance<BottomNavigationView>().single()
  }

  private fun icon(tabs: HybridNavigationTabs): Drawable? = bar(tabs).menu.getItem(0).icon

  private fun image(): TabBarImage {
    val bitmap = Bitmap.createBitmap(24, 24, Bitmap.Config.ARGB_8888)
    return TabBarImage.First(HybridImage(bitmap))
  }

  private fun resourceIds(tabs: HybridNavigationTabs): List<String?> {
    val bar = bar(tabs)
    val menu = bar.getChildAt(0) as ViewGroup
    return menu.children.map { it.createAccessibilityNodeInfo().viewIdResourceName }.toList()
  }

  @Test fun tabButtonsReportTheirTestIDsAsResourceIDs() {
    val tabs = HybridNavigationTabs.constructor()
    val home = HybridNavigationScreen.constructor()
    val other = HybridNavigationScreen.constructor()
    home.tabBarButtonTestID = "home-tab"
    tabs.appendChild(home)
    tabs.appendChild(other)
    assertEquals(listOf("home-tab", null), resourceIds(tabs))

    other.tabBarButtonTestID = "other-tab"
    tabs.insertBefore(other, home)
    assertEquals(listOf("other-tab", "home-tab"), resourceIds(tabs))
  }

  @Test fun selectedImageIsTheCheckedStateOfTheIcon() {
    val tabs = HybridNavigationTabs.constructor()
    val home = HybridNavigationScreen.constructor()
    tabs.appendChild(home)
    home.tabBarImage = image()
    home.afterUpdate()
    val plain = icon(tabs)
    assertTrue(plain != null)
    assertFalse(plain is StateListDrawable)

    home.tabBarSelectedImage = image()
    home.afterUpdate()
    assertTrue(icon(tabs) is StateListDrawable)

    home.tabBarSelectedImage = null
    home.afterUpdate()
    val restored = icon(tabs)
    assertTrue(restored != null)
    assertFalse(restored is StateListDrawable)
  }

  @Test fun accessorySitsBetweenTheScreensAndTheBar() {
    val tabs = HybridNavigationTabs.constructor()
    val accessory = HybridNavigationTabsAccessory.constructor()
    val container = tabs.nativeState.view as ViewGroup
    tabs.appendChild(HybridNavigationScreen.constructor())
    tabs.appendChild(accessory)
    assertTrue(tabs.supportsBottomAccessory)
    assertEquals(3, container.childCount)
    assertTrue(container.getChildAt(1) === accessory.nativeState.view)
    assertTrue(container.getChildAt(2) === bar(tabs))

    val added = HybridNavigationScreen.constructor()
    tabs.insertBefore(added, accessory)
    assertEquals(2, bar(tabs).menu.size())

    tabs.removeChild(accessory)
    assertEquals(2, container.childCount)
    assertTrue(container.getChildAt(1) === bar(tabs))
  }
}
