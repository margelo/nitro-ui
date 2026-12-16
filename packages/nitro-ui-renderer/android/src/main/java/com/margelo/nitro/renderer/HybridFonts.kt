package com.margelo.nitro.renderer

import com.margelo.nitro.core.ArrayBuffer

class HybridFonts : HybridFontsSpec() {
  companion object : HybridFontsSpec.Companion {
    override fun hasResource(name: String): Boolean = AssetFonts.hasResource(name)

    override fun expectFont(name: String) {
      AssetFonts.expectFont(name)
    }

    override fun registerFont(name: String, data: ArrayBuffer) {
      AssetFonts.registerFont(name, data.getBuffer(false))
    }
  }
}
