package com.margelo.nitro.navigation

import android.graphics.Color
import android.view.View
import android.widget.ImageButton
import android.widget.Toolbar
import androidx.core.view.children
import androidx.fragment.app.FragmentActivity
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class NavigationStackScreenViewReviewTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()

  private fun backArrow(screen: NavigationStackScreenView): ImageButton {
    val toolbar = screen.children.filterIsInstance<Toolbar>().single()
    return toolbar.children.filterIsInstance<ImageButton>().single()
  }

  @Test @Config(qualifiers = "fr") fun labelIsLocalized() {
    activity.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    controller.setup()
    val screen = NavigationStackScreenView(activity, View(activity))
    screen.updateHeader(title = "Details", tint = null, shown = true, canGoBack = true, onBack = {})
    val expected = activity.getString(androidx.appcompat.R.string.abc_action_bar_up_description)
    val actual = backArrow(screen).contentDescription?.toString()
    println("REVIEW fr label expected=" + expected + " actual=" + actual)
    assertNotEquals("Navigate up", expected)
    assertEquals(expected, actual)
  }

  @Test fun labelSurvivesTintChange() {
    activity.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    controller.setup()
    val screen = NavigationStackScreenView(activity, View(activity))
    screen.updateHeader(title = "Details", tint = null, shown = true, canGoBack = true, onBack = {})
    screen.updateHeader(title = "Details", tint = Color.RED, shown = true, canGoBack = true, onBack = {})
    screen.updateHeader(title = "Details", tint = Color.BLUE, shown = false, canGoBack = true, onBack = {})
    screen.updateHeader(title = "Details", tint = Color.BLUE, shown = true, canGoBack = true, onBack = {})
    assertEquals("Navigate up", backArrow(screen).contentDescription?.toString())
  }
}
