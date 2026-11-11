package com.margelo.nitro.navigation

import android.view.View
import android.view.ViewGroup
import androidx.fragment.app.FragmentContainerView
import com.margelo.nitro.renderer.*

class HybridNavigationScreen private constructor(private val controller: HybridViewController) :
  HybridNavigationScreenSpec(), NativeView, ViewOperations by controller.rootState {
  override val nativeState
    get() = controller.rootState

  override val viewController: HybridViewControllerSpec
    get() = controller

  internal val fragment
    get() = controller.fragment

  override var sharedElementId: String? = null

  override var title: String? = null
    set(value) {
      field = value
      onTitleChanged?.invoke()
    }

  internal var onTitleChanged: (() -> Unit)? = null

  init {
    nativeState.bind(this)
    val backgroundColor = 0xffffffff.toDouble()
    nativeState.setBackgroundColor(backgroundColor)
  }

  override fun setFrame(frame: Frame) {
    // FragmentManager owns screen placement during native transitions.
    nativeState.layoutFrame = frame
  }

  internal fun findSharedElement(id: String): View? {
    return findSharedElement(nativeState.view, id)
  }

  private fun findSharedElement(view: View, id: String): View? {
    if (view is FragmentContainerView) return null
    if (view is SharedElementView && view.sharedElementId == id) {
      val child = view.getChildAt(0)
      if (child?.visibility == View.VISIBLE) return child
    }
    if (view is ViewGroup) {
      for (index in 0 until view.childCount) {
        val child = view.getChildAt(index)
        if (child.visibility != View.VISIBLE) continue
        val element = findSharedElement(child, id)
        if (element != null) return element
      }
    }
    return null
  }

  companion object : HybridNavigationScreenSpec.Companion {
    override fun constructor(): HybridNavigationScreen {
      val controller = HybridViewController()
      return HybridNavigationScreen(controller)
    }
  }
}
