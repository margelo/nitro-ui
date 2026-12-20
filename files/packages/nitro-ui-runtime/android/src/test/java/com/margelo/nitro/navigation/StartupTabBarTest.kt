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
import java.util.concurrent.ConcurrentLinkedQueue
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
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

  private fun collect(view: View, out: MutableList<View>, predicate: (View) -> Boolean) {
    if (predicate(view)) out.add(view)
    if (view is ViewGroup) for (i in 0 until view.childCount) collect(view.getChildAt(i), out, predicate)
  }

  private fun itemViews(bar: View): List<View> {
    val out = mutableListOf<View>()
    collect(bar, out) { it is NavigationBarItemView }
    return out
  }

  private fun waitForPreparedBar(): Boolean {
    val field = StartupViews.Kind::class.java.getDeclaredField("ready")
    field.isAccessible = true
    val queue = field.get(HybridNavigationTabs.startupViews) as ConcurrentLinkedQueue<*>
    val deadline = System.currentTimeMillis() + 15_000
    while (queue.isEmpty() && System.currentTimeMillis() < deadline) Thread.sleep(10)
    return queue.isNotEmpty()
  }

  @Test fun preparedTabItemsKeepTheirViewsWhenThreeScreensAreAppended() {
    preferences.edit().putInt("tabBarItems", 3).commit()
    StartupViews.start(AndroidHost.viewContext(activity), listOf(HybridNavigationTabs.startupViews))
    assertTrue("The background thread never made a tab bar", waitForPreparedBar())

    val tabs = HybridNavigationTabs.constructor()
    val bars = mutableListOf<View>()
    collect(tabs.nativeState.view, bars) { it is BottomNavigationView }
    val bar = bars.singleOrNull()
    assertNotNull("Expected one bar in the tabs", bar)
    val before = itemViews(bar!!)
    println("PROBE before: ${before.size} item views ${before.map { System.identityHashCode(it) }}")
    assertEquals("The prepared bar should have 3 item views", 3, before.size)

    val screens = (0 until 3).map { index ->
      HybridNavigationScreen.constructor().also { it.title = "Tab $index" }
    }
    for ((index, screen) in screens.withIndex()) {
      tabs.appendChild(screen)
      val now = itemViews(bar)
      val kept = before.count { old -> now.any { it === old } }
      println("PROBE after appendChild #${index + 1}: ${now.size} item views, $kept of the prepared views still present")
    }
    shadowOf(Looper.getMainLooper()).idle()

    val after = itemViews(bar)
    val kept = before.count { old -> after.any { it === old } }
    println("PROBE final: ${after.size} item views, $kept of 3 prepared views kept")
    assertEquals(3, after.size)
    assertEquals("Prepared tab item views kept after appending 3 screens", 3, kept)
  }
}
