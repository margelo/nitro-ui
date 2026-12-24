package com.margelo.nitro.renderer

import android.content.res.Configuration
import android.widget.FrameLayout
import androidx.fragment.app.FragmentActivity
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.RuntimeResources
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class AppearanceTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()
  private val colorSchemes = mutableListOf<ColorSchemeName>()
  private lateinit var appearance: HybridAppearance

  @Before fun attachHost() {
    activity.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    controller.setup()
    activity.setContentView(FrameLayout(activity))
    AndroidHost.attach(activity) {}
    RuntimeResources.setActive(true)
    appearance = HybridAppearance.constructor()
    val onColorSchemeChanged = Callback.native { colorScheme: ColorSchemeName ->
      colorSchemes += colorScheme
    }
    appearance.addOnColorSchemeChangedListener(onColorSchemeChanged)
  }

  @After fun detachHost() {
    controller.pause()
    controller.stop()
    controller.destroy()
    AndroidHost.detach(activity, preserve = false)
    appearance.setColorScheme(ColorSchemeOverride.AUTO)
    RuntimeResources.close()
  }

  /** Switches dark mode as Android does for an Activity that declares uiMode in android:configChanges. */
  private fun switchNightMode(nightMode: Int) {
    val configuration = Configuration(activity.resources.configuration)
    configuration.uiMode = (configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK.inv()) or nightMode
    activity.onConfigurationChanged(configuration)
  }

  @Test fun aDarkModeSwitchWithoutActivityRecreationNotifiesListeners() {
    switchNightMode(Configuration.UI_MODE_NIGHT_YES)
    assertEquals(listOf(ColorSchemeName.DARK), colorSchemes)
    switchNightMode(Configuration.UI_MODE_NIGHT_NO)
    assertEquals(listOf(ColorSchemeName.DARK, ColorSchemeName.LIGHT), colorSchemes)
  }

  @Test fun aConfigurationChangeThatKeepsTheColorSchemeDoesNotNotifyListeners() {
    switchNightMode(Configuration.UI_MODE_NIGHT_NO)
    assertEquals(emptyList<ColorSchemeName>(), colorSchemes)
  }

  @Test fun aSystemSwitchKeepsAForcedColorScheme() {
    appearance.setColorScheme(ColorSchemeOverride.DARK)
    switchNightMode(Configuration.UI_MODE_NIGHT_YES)
    switchNightMode(Configuration.UI_MODE_NIGHT_NO)
    assertEquals(listOf(ColorSchemeName.DARK), colorSchemes)
  }
}
