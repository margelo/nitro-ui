package com.margelo.nitro.renderer

import android.content.Context
import android.content.res.Configuration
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

  // Switching dark mode recreates the Activity, so the new Activity carries the new scheme.
  override fun onActivityAttached(activity: FragmentActivity) {
    val colorScheme = colorScheme(activity)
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

private fun colorScheme(context: Context): ColorSchemeName {
  val nightMode = context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
  return if (nightMode == Configuration.UI_MODE_NIGHT_YES) ColorSchemeName.DARK else ColorSchemeName.LIGHT
}
