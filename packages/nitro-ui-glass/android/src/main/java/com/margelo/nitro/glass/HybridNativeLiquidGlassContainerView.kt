package com.margelo.nitro.glass

import com.margelo.nitro.renderer.AndroidHost
import com.margelo.nitro.renderer.NativeView
import com.margelo.nitro.renderer.NitroViewGroup
import com.margelo.nitro.renderer.ViewOperations
import com.margelo.nitro.renderer.ViewState

// Android has no liquid glass material, so the container renders its children like a plain view.
class HybridNativeLiquidGlassContainerView
private constructor(
  override val nativeState: ViewState,
) : HybridNativeLiquidGlassContainerViewSpec(), NativeView, ViewOperations by nativeState {
  override var spacing: Double = 0.0

  init {
    nativeState.bind(this)
  }

  companion object : HybridNativeLiquidGlassContainerViewSpec.Companion {
    override fun constructor(): HybridNativeLiquidGlassContainerView {
      val view = NitroViewGroup(AndroidHost.context)
      return HybridNativeLiquidGlassContainerView(ViewState(view))
    }
  }
}
