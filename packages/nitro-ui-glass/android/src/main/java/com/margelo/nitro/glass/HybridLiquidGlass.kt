package com.margelo.nitro.glass

class HybridLiquidGlass : HybridLiquidGlassSpec() {
  companion object : HybridLiquidGlassSpec.Companion {
    override val isSupported: Boolean = false
  }
}
