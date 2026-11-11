package com.margelo.nitro.renderer

import android.graphics.Typeface

internal object AssetFonts {
  private val fonts = mutableMapOf<String, Typeface>()

  fun load(name: String): Typeface {
    return fonts.getOrPut(name) {
      val assets = AndroidHost.context.assets
      val path = "fonts/$name.ttf"
      Typeface.createFromAsset(assets, path)
    }
  }
}
