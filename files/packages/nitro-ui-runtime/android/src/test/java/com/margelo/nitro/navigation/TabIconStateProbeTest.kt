package com.margelo.nitro.navigation

import android.graphics.Bitmap
import android.graphics.drawable.BitmapDrawable
import android.os.Looper
import android.view.View
import android.view.ViewGroup
import android.widget.ImageView
import androidx.core.view.children
import androidx.fragment.app.FragmentActivity
import com.google.android.material.bottomnavigation.BottomNavigationView
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.renderer.AndroidHost
import com.margelo.nitro.renderer.HybridImage
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertSame
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowLayoutNode::class])
class TabIconStateProbeTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()

  @Before fun attachHost() {
    activity.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    controller.setup()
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

  private fun idle() = shadowOf(Looper.getMainLooper()).idle()

  private fun bar(tabs: HybridNavigationTabs): BottomNavigationView {
    val container = tabs.nativeState.view as ViewGroup
    return container.children.filterIsInstance<BottomNavigationView>().single()
  }

  private fun findIcon(view: View): ImageView? {
    if (view is ImageView && view.drawable != null) return view
    if (view is ViewGroup) for (child in view.children) { val found = findIcon(child); if (found != null) return found }
    return null
  }

  private fun shown(tabs: HybridNavigationTabs, index: Int): Any {
    val item = (bar(tabs).getChildAt(0) as ViewGroup).getChildAt(index)
    val icon = findIcon(item) ?: return "no ImageView with a drawable"
    val drawable = icon.drawable
    val current: android.graphics.drawable.Drawable? = drawable.current
    if (current == null) return "nothing (drawable=${drawable.javaClass.simpleName}, state=${icon.drawableState.toList()})"
    return (current as? BitmapDrawable)?.bitmap ?: "a ${current.javaClass.simpleName}"
  }

  private fun resourceIds(tabs: HybridNavigationTabs): List<String?> {
    val menu = bar(tabs).getChildAt(0) as ViewGroup
    return menu.children.map { it.createAccessibilityNodeInfo().viewIdResourceName }.toList()
  }

  @Test fun checkedTabDrawsSelectedBitmapAndUncheckedDrawsPlainBitmap() {
    val tabs = HybridNavigationTabs.constructor()
    val home = HybridNavigationScreen.constructor()
    val other = HybridNavigationScreen.constructor()
    tabs.appendChild(home)
    tabs.appendChild(other)
    activity.setContentView(tabs.nativeState.view)
    val plain = Bitmap.createBitmap(24, 24, Bitmap.Config.ARGB_8888)
    val selected = Bitmap.createBitmap(24, 24, Bitmap.Config.ARGB_8888)
    home.tabBarImage = TabBarImage.First(HybridImage(plain))
    home.tabBarSelectedImage = TabBarImage.First(HybridImage(selected))
    home.afterUpdate()
    idle()
    val first = shown(tabs, 0)
    println("PROBE selected tab draws selected bitmap: ${first === selected} (${if (first is Bitmap) "bitmap" else first})")
    assertSame("selected tab 0 should draw the selected bitmap", selected, first)

    tabs.selectedIndex = 1.0
    idle()
    val deselected = shown(tabs, 0)
    println("PROBE deselected tab draws plain bitmap: ${deselected === plain} (${if (deselected is Bitmap) "bitmap" else deselected})")
    assertSame("deselected tab 0 should draw the plain bitmap", plain, deselected)

    tabs.selectedIndex = 0.0
    idle()
    assertSame("reselected tab 0 should draw the selected bitmap again", selected, shown(tabs, 0))
  }

  @Test fun testIDsFollowTabsAfterRemovalAndChange() {
    val tabs = HybridNavigationTabs.constructor()
    val a = HybridNavigationScreen.constructor()
    val b = HybridNavigationScreen.constructor()
    val c = HybridNavigationScreen.constructor()
    a.tabBarButtonTestID = "a-tab"
    b.tabBarButtonTestID = "b-tab"
    c.tabBarButtonTestID = "c-tab"
    tabs.appendChild(a)
    tabs.appendChild(b)
    tabs.appendChild(c)
    activity.setContentView(tabs.nativeState.view)
    idle()
    assertEquals(listOf("a-tab", "b-tab", "c-tab"), resourceIds(tabs))
    tabs.removeChild(a)
    idle()
    println("PROBE after removing first tab: ${resourceIds(tabs)}")
    assertEquals(listOf("b-tab", "c-tab"), resourceIds(tabs))
    b.tabBarButtonTestID = null
    c.tabBarButtonTestID = "c2-tab"
    idle()
    println("PROBE after changing test IDs: ${resourceIds(tabs)}")
    assertEquals(listOf(null, "c2-tab"), resourceIds(tabs))
  }
}
