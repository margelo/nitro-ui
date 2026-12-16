package com.margelo.nitro.navigation

import android.content.Context
import android.graphics.drawable.Drawable
import android.view.View
import android.view.ViewGroup
import androidx.fragment.app.FragmentActivity
import androidx.fragment.app.FragmentContainerView
import com.google.android.material.color.MaterialColors
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.ErrorSource
import com.margelo.nitro.core.GlobalErrorHandler
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.core.callOnUI
import com.margelo.nitro.core.createMainHandler
import com.margelo.nitro.renderer.*

class HybridNavigationScreen private constructor(private val controller: HybridViewController) :
  HybridNavigationScreenSpec(), NativeView, ViewOperations by controller.rootState, ActivityAttachment {
  override val nativeState
    get() = controller.rootState

  override val viewController: HybridViewControllerSpec
    get() = controller

  internal val fragment
    get() = controller.fragment

  override var sharedElementId: String? = null

  override var androidBackTransition: Callback<(AndroidBackTransitionInput) -> AndroidBackTransitionFrame>? = null

  override var onAndroidBackPress: Callback<() -> Unit>? = null
    set(value) {
      field = value
      onOptionsChanged?.invoke()
    }

  override var title: String? = null
    set(value) {
      field = value
      onOptionsChanged?.invoke()
    }

  override var headerTintColor: Double? = null
    set(value) {
      headerTintArgb = value?.let(ViewState::colorToArgb)
      field = value
      onOptionsChanged?.invoke()
    }

  internal var headerTintArgb: Int? = null
    private set

  override var headerShown: Boolean = true
    set(value) {
      field = value
      onOptionsChanged?.invoke()
    }

  override var presentation: ScreenPresentation = ScreenPresentation.CARD

  internal var onOptionsChanged: (() -> Unit)? = null

  override var tabBarImage: TabBarImage? = null
    set(value) {
      field = value
      needsTabBarIconUpdate = true
    }

  override var tabBarSFSymbol: String? = null
    set(value) {
      require(value == null) { "SF Symbols are only available on iOS. Use Platform.select to pass an image on Android." }
      field = value
    }

  internal var tabBarIconDrawable: Drawable? = null
    private set

  override var tabBarBadge: String? = null
    set(value) {
      field = value
      onTabBarItemChanged?.invoke()
    }

  internal var onTabBarItemChanged: (() -> Unit)? = null

  private var needsTabBarIconUpdate = false
  private val handler = createMainHandler()

  init {
    AndroidHost.register(this)
    nativeState.bind(this)
    updateBackgroundColor(AndroidHost.context)
  }

  // Switching dark mode recreates the Activity, and this screen moves to the new one with its old color, so it sets the color again.
  override fun onActivityAttached(activity: FragmentActivity) = updateBackgroundColor(activity)

  override fun onActivityDetached() = Unit

  private fun updateBackgroundColor(context: Context) {
    val argb = MaterialColors.getColor(context, android.R.attr.colorBackground, "NavigationScreen")
    nativeState.setBackgroundColor(ViewState.argbToColor(argb))
  }

  override fun setFrame(frame: Frame) {
    // FragmentManager owns screen placement during native transitions.
    nativeState.layoutFrame = frame
  }

  override var modalPresentationStyle: ModalPresentationStyle?
    get() = null
    set(_) {}

  override var sheetPresentationController: SheetPresentationControllerOptions?
    get() = null
    set(_) {}

  override var bottomSheetBehavior: BottomSheetBehaviorOptions? = null
    set(value) {
      field = value
      needsSheetUpdate = true
    }

  override var sheetGrabberVisible: Boolean? = null
    set(value) {
      field = value
      needsSheetUpdate = true
    }

  override var sheetCornerRadius: Double? = null
    set(value) {
      field = value
      needsSheetUpdate = true
    }

  override var sheetExpandsWhenScrolledToEdge: Boolean? = null
    set(value) {
      field = value
      needsSheetUpdate = true
    }

  private val bottomSheetStateListeners = mutableSetOf<Callback<(BottomSheetState) -> Unit>>()

  // iOS only. Android never calls this listener.
  override fun addOnSelectedDetentIdentifierChangedListener(listener: Callback<(selectedDetentIdentifier: String?) -> Unit>): ListenerSubscription {
    val remove: Callback<() -> Unit> = Callback.native { Unit }
    return ListenerSubscription(remove)
  }

  override fun addOnBottomSheetStateChangedListener(listener: Callback<(state: BottomSheetState) -> Unit>): ListenerSubscription {
    bottomSheetStateListeners.add(listener)
    val remove: Callback<() -> Unit> =
      Callback.native {
        bottomSheetStateListeners.remove(listener)
        Unit
      }
    return ListenerSubscription(remove)
  }

  internal fun notifyBottomSheetStateChanged(state: BottomSheetState) {
    for (listener in bottomSheetStateListeners.toList()) listener.callOnUI(state)
  }

  private var needsSheetUpdate = false

  override fun afterUpdate() {
    nativeState.afterUpdate()
    if (needsSheetUpdate) {
      needsSheetUpdate = false
      onOptionsChanged?.invoke()
    }
    if (!needsTabBarIconUpdate) return
    needsTabBarIconUpdate = false
    updateTabBarIcon()
  }

  private fun updateTabBarIcon() {
    when (val image = tabBarImage) {
      is TabBarImage.First -> setTabBarIcon(image.value)
      is TabBarImage.Second -> loadTabBarIcon(image.value)
      null -> setTabBarIcon(null)
    }
  }

  private fun loadTabBarIcon(loader: HybridImageLoaderSpec) {
    val result = loader.loadImage()
    result.then { image -> onMain { if (isTabBarIcon(loader)) setTabBarIcon(image) } }
    result.catch { error -> onMain { GlobalErrorHandler.reportError(ErrorSource.UI_CALLBACK, error) } }
  }

  // The icon can change while an earlier one is still loading, and that load must not replace it.
  private fun isTabBarIcon(loader: HybridImageLoaderSpec): Boolean {
    return when (val image = tabBarImage) {
      is TabBarImage.Second -> image.value === loader
      is TabBarImage.First, null -> false
    }
  }

  private fun onMain(action: () -> Unit) {
    handler.post { RuntimeResources.whenActive(action) }
  }

  private fun setTabBarIcon(image: HybridImageSpec?) {
    if (image == null) tabBarIconDrawable = null
    else {
      tabBarIconDrawable = image.makeDrawable()
    }
    onTabBarItemChanged?.invoke()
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
