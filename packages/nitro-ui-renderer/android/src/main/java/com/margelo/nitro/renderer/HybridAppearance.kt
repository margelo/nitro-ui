package com.margelo.nitro.renderer

import android.content.Context
import android.content.res.Configuration
import androidx.appcompat.app.AppCompatDelegate
import androidx.fragment.app.FragmentActivity
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.callAndForget

class HybridAppearance : HybridAppearanceSpec(), ActivityAttachment {
  private val listeners = mutableSetOf<Callback<(ColorSchemeName) -> Unit>>()
  private var lastColorScheme = colorScheme(AndroidHost.context)

  init {
    AndroidHost.register(this)
  }

  override fun getColorScheme() = colorScheme(AndroidHost.context)

  override fun addOnColorSchemeChangedListener(
    listener: Callback<(ColorSchemeName) -> Unit>
  ): ListenerSubscription {
    listeners.add(listener)
    val remove: Callback<() -> Unit> =
      Callback.native {
        listeners.remove(listener)
        Unit
      }
    return ListenerSubscription(remove)
  }

  override fun setColorScheme(colorScheme: ColorSchemeOverride) {
    val mode = when (colorScheme) {
      ColorSchemeOverride.LIGHT -> AppCompatDelegate.MODE_NIGHT_NO
      ColorSchemeOverride.DARK -> AppCompatDelegate.MODE_NIGHT_YES
      ColorSchemeOverride.AUTO -> AppCompatDelegate.MODE_NIGHT_FOLLOW_SYSTEM
    }
    AppCompatDelegate.setDefaultNightMode(mode)
  }

  // Switching dark mode recreates the Activity, so the new Activity carries the new scheme.
  override fun onActivityAttached(activity: FragmentActivity) = notifyIfChanged(colorScheme(activity))

  // An Activity that declares uiMode in android:configChanges stays alive when dark mode switches.
  override fun onConfigurationChanged(configuration: Configuration) {
    // A system switch arrives with the system's scheme before AppCompat puts a forced scheme back.
    val colorScheme = when (AppCompatDelegate.getDefaultNightMode()) {
      AppCompatDelegate.MODE_NIGHT_NO -> ColorSchemeName.LIGHT
      AppCompatDelegate.MODE_NIGHT_YES -> ColorSchemeName.DARK
      else -> colorScheme(configuration)
    }
    notifyIfChanged(colorScheme)
  }

  private fun notifyIfChanged(colorScheme: ColorSchemeName) {
    if (colorScheme == lastColorScheme) return
    lastColorScheme = colorScheme
    val current = listeners.toList()
    for (listener in current) listener.callAndForget(colorScheme)
  }

  override fun onActivityDetached() = Unit

  companion object : HybridAppearanceSpec.Companion {
    override fun constructor() = HybridAppearance()
  }
}

private fun colorScheme(context: Context) = colorScheme(context.resources.configuration)

private fun colorScheme(configuration: Configuration): ColorSchemeName {
  val nightMode = configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
  return if (nightMode == Configuration.UI_MODE_NIGHT_YES) ColorSchemeName.DARK else ColorSchemeName.LIGHT
}
