package com.margelo.nitro.core

class HybridPlatform : HybridPlatformSpec() {
  companion object : HybridPlatformSpec.Companion {
    override val OS = PlatformOS.ANDROID
  }
}
