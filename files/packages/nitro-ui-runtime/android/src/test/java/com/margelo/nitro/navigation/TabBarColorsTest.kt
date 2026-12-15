package com.margelo.nitro.navigation

import android.content.res.ColorStateList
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
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotSame
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.LooperMode

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowLayoutNode::class])
@LooperMode(LooperMode.Mode.PAUSED)
class TabBarColorsTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()
  private lateinit var tabs: HybridNavigationTabs

  private val checked = intArrayOf(android.R.attr.state_enabled, android.R.attr.state_checked)
  private val normal = intArrayOf(android.R.attr.state_enabled)

  // 0xRRGGBBAA inputs and their expected ARGB ints
  private val orange = 0xf97316ffL.toDouble()
  private val orangeArgb = 0xFFF97316.toInt()
  private val gray = 0xd1d5dbffL.toDouble()
  private val grayArgb = 0xFFD1D5DB.toInt()
  private val navy = 0x132238ffL.toDouble()
  private val navyArgb = 0xFF132238.toInt()
  private val slate = 0x334155ffL.toDouble()
  private val slateArgb = 0xFF334155.toInt()

  @Before fun setUp() {
    activity.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    controller.setup()
    val host = FragmentContainerView(activity)
    host.id = View.generateViewId()
    activity.setContentView(host)
    AndroidHost.attach(activity) {}
    RuntimeResources.setActive(true)
    tabs = HybridNavigationTabs.constructor()
  }

  @After fun tearDown() {
    controller.pause()
    controller.stop()
    controller.destroy()
    AndroidHost.detach(activity, preserve = false)
    RuntimeResources.close()
  }

  private fun bar(): BottomNavigationView {
    val container = tabs.nativeState.view as LinearLayout
    for (i in 0 until container.childCount) {
      val child = container.getChildAt(i)
      if (child is BottomNavigationView) return child
    }
    error("No BottomNavigationView in the tabs container")
  }

  private fun hex(c: Int) = String.format("#%08X", c)
  private fun color(list: ColorStateList?, state: IntArray): Int = list!!.getColorForState(state, 0x12345678)
  private fun icon(b: BottomNavigationView, state: IntArray) = color(b.itemIconTintList, state)
  private fun text(b: BottomNavigationView, state: IntArray) = color(b.itemTextColor, state)

  private fun clearAll() {
    tabs.tabBarActiveTintColor = null
    tabs.tabBarInactiveTintColor = null
    tabs.tabBarBackgroundColor = null
    tabs.tabBarActiveIndicatorColor = null
  }

  private fun setAll() {
    tabs.tabBarActiveTintColor = orange
    tabs.tabBarInactiveTintColor = gray
    tabs.tabBarBackgroundColor = navy
    tabs.tabBarActiveIndicatorColor = slate
  }

  private fun assertCustom(b: BottomNavigationView, label: String) {
    assertEquals("$label: checked icon", hex(orangeArgb), hex(icon(b, checked)))
    assertEquals("$label: checked text", hex(orangeArgb), hex(text(b, checked)))
    assertEquals("$label: unchecked icon", hex(grayArgb), hex(icon(b, normal)))
    assertEquals("$label: unchecked text", hex(grayArgb), hex(text(b, normal)))
    val bg = b.background
    assertTrue("$label: background should be ColorDrawable, was ${bg?.javaClass}", bg is ColorDrawable)
    assertEquals("$label: background color", hex(navyArgb), hex((bg as ColorDrawable).color))
    assertEquals("$label: indicator", hex(slateArgb), hex(b.itemActiveIndicatorColor!!.defaultColor))
  }

  @Test fun activeTintChangesOnlyTheCheckedStateAndClearRestoresDefault() {
    val b = bar()
    val defCheckedIcon = icon(b, checked)
    val defNormalIcon = icon(b, normal)
    val defCheckedText = text(b, checked)
    val defNormalText = text(b, normal)
    println("TABCOLORS defaults checkedIcon=${hex(defCheckedIcon)} normalIcon=${hex(defNormalIcon)} checkedText=${hex(defCheckedText)} normalText=${hex(defNormalText)}")
    tabs.tabBarActiveTintColor = orange
    assertEquals(hex(orangeArgb), hex(icon(b, checked)))
    assertEquals(hex(orangeArgb), hex(text(b, checked)))
    assertEquals("unchecked icon must keep default", hex(defNormalIcon), hex(icon(b, normal)))
    assertEquals("unchecked text must keep default", hex(defNormalText), hex(text(b, normal)))
    tabs.tabBarActiveTintColor = null
    assertEquals(hex(defCheckedIcon), hex(icon(b, checked)))
    assertEquals(hex(defNormalIcon), hex(icon(b, normal)))
    assertEquals(hex(defCheckedText), hex(text(b, checked)))
    assertEquals(hex(defNormalText), hex(text(b, normal)))
  }

  @Test fun allColorsApplyAndClearingRestoresOriginals() {
    val b = bar()
    val origBg = b.background
    val origBgTint = b.backgroundTintList
    val origIndicator = b.itemActiveIndicatorColor
    val origIconTint = b.itemIconTintList
    val origTextTint = b.itemTextColor
    println("TABCOLORS originalBackground=${origBg?.javaClass?.name} indicator=${origIndicator?.defaultColor?.let(::hex)}")
    setAll()
    assertCustom(b, "initial bar")
    clearAll()
    assertSame("background drawable restored", origBg, b.background)
    assertEquals("background tint restored", origBgTint, b.backgroundTintList)
    assertEquals("indicator restored", origIndicator?.defaultColor, b.itemActiveIndicatorColor?.defaultColor)
    assertSame("icon tint list restored", origIconTint, b.itemIconTintList)
    assertSame("text tint list restored", origTextTint, b.itemTextColor)
  }

  @Test fun recreatedBarKeepsColorsAndClearsToItsOwnDefaults() {
    val old = bar()
    setAll()
    tabs.onActivityAttached(activity)
    val replacement = bar()
    assertNotSame("onActivityAttached should replace the bar", old, replacement)
    assertCustom(replacement, "recreated bar")
    clearAll()
    assertFalse("recreated bar background should no longer be a ColorDrawable", replacement.background is ColorDrawable)
    // Compare with a fresh tabs instance's defaults.
    val fresh = HybridNavigationTabs.constructor()
    val freshContainer = fresh.nativeState.view as LinearLayout
    var freshBar: BottomNavigationView? = null
    for (i in 0 until freshContainer.childCount) { val c = freshContainer.getChildAt(i); if (c is BottomNavigationView) freshBar = c }
    val fb = freshBar!!
    assertEquals(hex(icon(fb, checked)), hex(icon(replacement, checked)))
    assertEquals(hex(icon(fb, normal)), hex(icon(replacement, normal)))
    assertEquals(fb.itemActiveIndicatorColor?.defaultColor, replacement.itemActiveIndicatorColor?.defaultColor)
  }
}
