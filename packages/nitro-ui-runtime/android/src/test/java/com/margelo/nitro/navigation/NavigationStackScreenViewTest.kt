package com.margelo.nitro.navigation

import android.view.View
import android.widget.ImageButton
import android.widget.Toolbar
import androidx.core.view.children
import androidx.fragment.app.FragmentActivity
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class NavigationStackScreenViewTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()

  @Test fun backArrowIsLabeledForScreenReaders() {
    activity.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    controller.setup()
    val content = View(activity)
    val screen = NavigationStackScreenView(activity, content)
    screen.updateHeader(title = "Details", tint = null, shown = true, canGoBack = true, onBack = {})
    screen.updateHeader(title = "Details", tint = null, shown = true, canGoBack = false, onBack = null)
    screen.updateHeader(title = "Details", tint = null, shown = true, canGoBack = true, onBack = {})
    val toolbar = screen.children.filterIsInstance<Toolbar>().single()
    val backArrow = toolbar.children.filterIsInstance<ImageButton>().single()
    assertEquals("Navigate up", backArrow.contentDescription)
  }
}
