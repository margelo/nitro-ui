package com.margelo.nitro.navigation

import com.margelo.nitro.renderer.*

class HybridNavigationScreen private constructor(private val controller: HybridViewController) :
  HybridNavigationScreenSpec(), NativeView, ViewOperations by controller.rootState {
  override val nativeState
    get() = controller.rootState

  override val viewController: HybridViewControllerSpec
    get() = controller

  override var title: String? = null
    set(value) {
      field = value
      onTitleChanged?.invoke()
    }

  internal var onTitleChanged: (() -> Unit)? = null

  init {
    nativeState.bind(this)
    val backgroundColor = 0xffffffff.toDouble()
    val color = BackgroundColor.First(backgroundColor)
    nativeState.setBackgroundColor(color)
  }

  override fun setFrame(frame: Frame) {
    // FragmentManager owns screen placement during native transitions.
    nativeState.layoutFrame = frame
  }

  companion object : HybridNavigationScreenSpec.Companion {
    override fun constructor(): HybridNavigationScreen {
      val controller = HybridViewController()
      return HybridNavigationScreen(controller)
    }
  }
}
