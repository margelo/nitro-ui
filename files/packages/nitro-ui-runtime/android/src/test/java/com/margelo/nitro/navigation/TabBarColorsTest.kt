package com.margelo.nitro.navigation

import android.graphics.drawable.ColorDrawable
import android.view.View
import android.widget.LinearLayout
import androidx.fragment.app.FragmentActivity
import androidx.fragment.app.FragmentContainerView
import com.google.android.material.bottomnavigation.BottomNavigationView
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.renderer.AndroidHost
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotSame
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.android.controller.ActivityController
import org.robolectric.annotation.Config
import org.robolectric.annotation.LooperMode

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowLayoutNode::class])
@LooperMode(LooperMode.Mode.PAUSED)
class TabBarColorsTest {
  private val checked = intArrayOf(android.R.attr.state_enabled, android.R.attr.state_checked)
  private val normal = intArrayOf(android.R.attr.state_enabled)

  private val orange = 0xf97316ffL.toDouble()
  private val gray = 0xd1d5dbffL.toDouble()
  private val navy = 0x132238ffL.toDouble()
  private val slate = 0x334155ffL.toDouble()
  private val orangeArgb = 0xFFF97316L.toInt()
  private val grayArgb = 0xFFD1D5DBL.toInt()
  private val navyArgb = 0xFF132238L.toInt()
  private val slateArgb = 0xFF334155L.toInt()

  private val controllers = mutableListOf<ActivityController<FragmentActivity>>()
  private lateinit var current: FragmentActivity
  private lateinit var tabs: HybridNavigationTabs

  private fun startActivity(): FragmentActivity {
    val controller = Robolectric.buildActivity(FragmentActivity::class.java)
    controllers.add(controller)
    val activity = controller.get()
    activity.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    controller.setup()
    val host = FragmentContainerView(activity)
    host.id = View.generateViewId()
    activity.setContentView(host)
    return activity
  }

  @Before fun setUp() {
    current = startActivity()
    AndroidHost.attach(current) {}
    RuntimeResources.setActive(true)
    tabs = HybridNavigationTabs.constructor()
  }

  @After fun tearDown() {
    AndroidHost.detach(current, preserve = false)
    RuntimeResources.close()
    for (controller in controllers) {
      controller.pause()
      controller.stop()
      controller.destroy()
    }
  }

  private fun bar(): BottomNavigationView {
    val container = tabs.nativeState.view as LinearLayout
    val bars = (0 until container.childCount).map { container.getChildAt(it) }.filterIsInstance<BottomNavigationView>()
    assertEquals("Exactly one bar in the tabs container", 1, bars.size)
    return bars[0]
  }

  private fun recreate() {
    AndroidHost.detach(current, preserve = true)
    current = startActivity()
    AndroidHost.attach(current) {}
  }

  private fun setAll() {
    tabs.tabBarActiveTintColor = orange
    tabs.tabBarInactiveTintColor = gray
    tabs.tabBarBackgroundColor = navy
    tabs.tabBarActiveIndicatorColor = slate
  }

  private fun clearAll() {
    tabs.tabBarActiveTintColor = null
    tabs.tabBarInactiveTintColor = null
    tabs.tabBarBackgroundColor = null
    tabs.tabBarActiveIndicatorColor = null
  }

  private fun assertCustom(bar: BottomNavigationView) {
    assertEquals("icon checked", orangeArgb, bar.itemIconTintList!!.getColorForState(checked, 0))
    assertEquals("icon unchecked", grayArgb, bar.itemIconTintList!!.getColorForState(normal, 0))
    assertEquals("text checked", orangeArgb, bar.itemTextColor!!.getColorForState(checked, 0))
    assertEquals("text unchecked", grayArgb, bar.itemTextColor!!.getColorForState(normal, 0))
    val background = bar.background
    assertTrue("background is ColorDrawable but was $background", background is ColorDrawable)
    assertEquals("background", navyArgb, (background as ColorDrawable).color)
    assertNull("background tint", bar.backgroundTintList)
    assertEquals("indicator", slateArgb, bar.itemActiveIndicatorColor!!.defaultColor)
  }

  private data class Defaults(val iconChecked: Int, val iconNormal: Int, val textChecked: Int, val textNormal: Int, val background: Any?, val indicator: Int?)

  private fun defaults(bar: BottomNavigationView) = Defaults(
    bar.itemIconTintList!!.getColorForState(checked, 0),
    bar.itemIconTintList!!.getColorForState(normal, 0),
    bar.itemTextColor!!.getColorForState(checked, 0),
    bar.itemTextColor!!.getColorForState(normal, 0),
    bar.background,
    bar.itemActiveIndicatorColor?.defaultColor,
  )

  private fun assertDefaults(expected: Defaults, bar: BottomNavigationView) {
    val actual = defaults(bar)
    assertEquals("icon/text defaults", expected.copy(background = null), actual.copy(background = null))
    assertSame("background drawable restored", expected.background, actual.background)
  }

  @Test fun activeTintKeepsDefaultInactiveColor() {
    val bar = bar()
    val original = defaults(bar)
    println("Default M3 colors: $original")
    tabs.tabBarActiveTintColor = orange
    assertEquals(orangeArgb, bar.itemIconTintList!!.getColorForState(checked, 0))
    assertEquals(orangeArgb, bar.itemTextColor!!.getColorForState(checked, 0))
    assertEquals("unchecked icon keeps default", original.iconNormal, bar.itemIconTintList!!.getColorForState(normal, 0))
    assertEquals("unchecked text keeps default", original.textNormal, bar.itemTextColor!!.getColorForState(normal, 0))
    assertSame("background untouched", original.background, bar.background)
  }

  @Test fun appliesAndClearsAllColors() {
    val bar = bar()
    val original = defaults(bar)
    setAll()
    assertCustom(bar)
    clearAll()
    assertDefaults(original, bar)
  }

  @Test fun activityRecreationReappliesColorsToTheNewBar() {
    val oldBar = bar()
    setAll()
    recreate()
    val newBar = bar()
    assertNotSame("The Activity recreation replaces the bar", oldBar, newBar)
    assertCustom(newBar)
  }

  @Test fun clearingAfterRecreationRestoresTheNewBarDefaults() {
    recreate()
    val fresh = defaults(bar())
    // Recreate again with colors set, then clear them.
    setAll()
    recreate()
    val newBar = bar()
    val newDefaultsBackground = newBar.background
    clearAll()
    val actual = defaults(newBar)
    assertEquals("defaults after clearing", fresh.copy(background = null), actual.copy(background = null))
    assertTrue("background is not the custom ColorDrawable", newBar.background !is ColorDrawable || newBar.background !== newDefaultsBackground)
  }
}
