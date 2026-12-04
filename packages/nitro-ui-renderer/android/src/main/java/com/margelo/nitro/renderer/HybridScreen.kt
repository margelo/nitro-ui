package com.margelo.nitro.renderer

import android.provider.Settings

class HybridScreen : HybridScreenSpec() {
  override val size: Size
    get() {
      val content = AndroidHost.activity.findViewById<android.view.View>(android.R.id.content)
      val density = content.resources.displayMetrics.density.toDouble()
      return Size(content.width / density, content.height / density)
    }

  override val displayScale
    get() = AndroidHost.activity.resources.displayMetrics.density.toDouble()

  override val brightness: Double
    get() {
      val activity = AndroidHost.activity
      val requested = activity.window.attributes.screenBrightness
      if (requested >= 0) return requested.toDouble()
      return Settings.System.getInt(activity.contentResolver, Settings.System.SCREEN_BRIGHTNESS) /
        255.0
    }

  companion object : HybridScreenSpec.Companion
}
