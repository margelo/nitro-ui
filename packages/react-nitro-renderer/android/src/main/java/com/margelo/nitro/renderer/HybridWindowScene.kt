package com.margelo.nitro.renderer

class HybridWindowScene : HybridWindowSceneSpec() {
  val registeredWindows = mutableListOf<HybridWindowSpec>()
  override val windows
    get() = registeredWindows.toTypedArray()

  companion object : HybridWindowSceneSpec.Companion
}
