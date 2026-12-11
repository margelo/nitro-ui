package com.margelo.nitro.navigation

import android.content.Context
import android.view.View
import com.margelo.nitro.renderer.AndroidHost
import com.margelo.nitro.renderer.HybridViewSpec
import com.margelo.nitro.renderer.NativeView
import com.margelo.nitro.renderer.NitroViewGroup
import com.margelo.nitro.renderer.ViewOperations
import com.margelo.nitro.renderer.ViewState

class HybridNavigationSharedElement
private constructor(
  private val element: SharedElementView,
  override val nativeState: ViewState,
) : HybridNavigationSharedElementSpec(), NativeView, ViewOperations by nativeState {
  override var sharedElementId: String?
    get() = element.sharedElementId
    set(value) {
      element.sharedElementId = value
    }

  init {
    nativeState.bind(this)
  }

  override fun appendChild(child: HybridViewSpec) {
    val current = element.getChildAt(0)
    val state = ViewState.of(child)
    require(current == null || current === state.view) { "SharedElement expects one native child." }
    nativeState.appendChild(child)
  }

  override fun insertBefore(child: HybridViewSpec, beforeChild: HybridViewSpec) {
    require(child === beforeChild) { "SharedElement expects one native child." }
  }

  companion object : HybridNavigationSharedElementSpec.Companion {
    override fun constructor(): HybridNavigationSharedElement {
      val element = SharedElementView(AndroidHost.context)
      val state = ViewState(element)
      return HybridNavigationSharedElement(element, state)
    }
  }
}

internal class SharedElementView(context: Context) : NitroViewGroup(context) {
  private val childTransitionName = "nitro-ui-navigation-${View.generateViewId()}"
  var sharedElementId: String? = null

  // Only assigns the child's transitionName; layout stays NitroViewGroup's.
  override val placesChildrenFromFrames: Boolean get() = true

  override fun onViewAdded(child: View) {
    super.onViewAdded(child)
    child.transitionName = childTransitionName
  }

  override fun onViewRemoved(child: View) {
    child.transitionName = null
    super.onViewRemoved(child)
  }
}
