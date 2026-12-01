package com.margelo.nitro.renderer

import com.margelo.nitro.core.ArrayBuffer

class HybridFonts : HybridFontsSpec() {
  companion object : HybridFontsSpec.Companion {
    override fun registerFont(name: String, data: ArrayBuffer) {
      AssetFonts.registerFont(name, data.getBuffer(false))
    }
  }
}
