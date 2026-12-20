package com.margelo.nitro.navigation

import android.content.Context
import android.os.Looper
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import androidx.fragment.app.FragmentActivity
import com.google.android.material.bottomnavigation.BottomNavigationView
import com.google.android.material.navigation.NavigationBarItemView
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.renderer.AndroidHost
import com.margelo.nitro.renderer.StartupViews
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertSame
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.LooperMode
import org.robolectric.shadows.ShadowLog

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowLayoutNode::class])
@LooperMode(LooperMode.Mode.PAUSED)
class StartupTabBarTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()
  private val preferences =
    RuntimeEnvironment.getApplication().getSharedPreferences("com.margelo.nitroui.startup", Context.MODE_PRIVATE)

  @Before fun attachHost() {
    ShadowLog.stream = System.out
    preferences.edit().clear().commit()
    activity.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    controller.setup()
    activity.setContentView(FrameLayout(activity))
    AndroidHost.attach(activity) {}
    RuntimeResources.setActive(true)
  }

  @After fun detachHost() {
    StartupViews.cancel()
    controller.pause()
    controller.stop()
    controller.destroy()
    AndroidHost.detach(activity, preserve = false)
    RuntimeResources.close()
  }

  private fun collect(view: View, out: MutableList<View>) {
    if (view is NavigationBarItemView) out.add(view)
    if (view is ViewGroup) for (i in 0 until view.childCount) collect(view.getChildAt(i), out)
  }

  private fun itemViews(bar: View): List<View> {
    val out = mutableListOf<View>()
    collect(bar, out)
    return out
  }

  private fun barOf(tabs: HybridNavigationTabs): BottomNavigationView {
    val field = HybridNavigationTabs::class.java.getDeclaredField("bar")
    field.isAccessible = true
    return field.get(tabs) as BottomNavigationView
  }

  @Test fun preparedTabItemsKeepTheirViewsWhenThreeScreensAreAppended() {
    // No stored count, so the background thread makes nothing; the bar is made here with the Kind's own make().
    StartupViews.start(AndroidHost.viewContext(activity), listOf(HybridNavigationTabs.startupViews))
    HybridNavigationTabs.startupViews.prepare(AndroidHost.viewContext(activity), 3)
    val prepared = HybridNavigationTabs.startupViews.take()
    assertNotNull("make() produced no bar", prepared)
    val before = itemViews(prepared!!)
    println("PROBE prepared bar: menu=${prepared.menu.size()} itemViews=${before.size}")
    assertEquals("The prepared bar should have 3 item views", 3, before.size)
    // Put it back so constructor() takes it, as at a real startup.
    val readyField = StartupViews.Kind::class.java.getDeclaredField("ready")
    readyField.isAccessible = true
    @Suppress("UNCHECKED_CAST")
    (readyField.get(HybridNavigationTabs.startupViews) as java.util.Queue<Any>).add(prepared)

    val tabs = HybridNavigationTabs.constructor()
    val bar = barOf(tabs)
    assertSame("constructor() should use the prepared bar", prepared, bar)

    val screens = (0 until 3).map { index -> HybridNavigationScreen.constructor().also { it.title = "Tab $index" } }
    for ((index, screen) in screens.withIndex()) {
      tabs.appendChild(screen)
      val now = itemViews(bar)
      val kept = before.count { old -> now.any { it === old } }
      println("PROBE after appendChild #${index + 1}: menu=${bar.menu.size()} itemViews=${now.size} preparedKept=$kept")
    }
    shadowOf(Looper.getMainLooper()).idle()

    val after = itemViews(bar)
    val kept = before.count { old -> after.any { it === old } }
    println("PROBE final: itemViews=${after.size} preparedKept=$kept of 3")
    assertEquals(3, after.size)
    assertEquals("Prepared tab item views kept after appending 3 screens", 3, kept)
  }
}
