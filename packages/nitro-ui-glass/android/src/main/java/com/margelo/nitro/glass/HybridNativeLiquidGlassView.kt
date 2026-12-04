package com.margelo.nitro.glass

import com.margelo.nitro.renderer.AndroidHost
import com.margelo.nitro.renderer.NativeView
import com.margelo.nitro.renderer.NitroViewGroup
import com.margelo.nitro.renderer.ViewOperations
import com.margelo.nitro.renderer.ViewState

// Android has no liquid glass material, so the view renders its children like a plain view.
class HybridNativeLiquidGlassView
private constructor(
  override val nativeState: ViewState,
) : HybridNativeLiquidGlassViewSpec(), NativeView, ViewOperations by nativeState {
  override var effect: LiquidGlassEffect = LiquidGlassEffect.REGULAR
  override var interactive: Boolean = false
  override var tintColor: Double? = null
  override var colorScheme: LiquidGlassColorScheme = LiquidGlassColorScheme.SYSTEM
  override var animated: Boolean = true
  override var animationDuration: Double? = null

  init {
    nativeState.bind(this)
  }

  companion object : HybridNativeLiquidGlassViewSpec.Companion {
    override fun constructor(): HybridNativeLiquidGlassView {
      val view = NitroViewGroup(AndroidHost.context)
      return HybridNativeLiquidGlassView(ViewState(view))
    }
  }
}
