package com.margelo.nitro.navigation

import android.content.Context
import android.graphics.drawable.Drawable
import android.graphics.drawable.StateListDrawable
import android.view.View
import android.view.ViewGroup
import androidx.fragment.app.FragmentActivity
import androidx.fragment.app.FragmentContainerView
import com.google.android.material.color.MaterialColors
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.ErrorSource
import com.margelo.nitro.core.GlobalErrorHandler
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.core.createMainHandler
import com.margelo.nitro.renderer.*

/** Half the screen, then full, when a screen doesn't set its own heights. */
private val DEFAULT_DETENTS = doubleArrayOf(0.5, 1.0)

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

  override var tabBarSelectedImage: TabBarImage? = null
    set(value) {
      field = value
      needsTabBarSelectedIconUpdate = true
    }

  override var tabBarSelectedSFSymbol: String? = null
    set(value) {
      require(value == null) { "SF Symbols are only available on iOS. Use Platform.select to pass an image on Android." }
      field = value
    }

  /** The tab bar icon, which shows the selected image while its tab is checked. */
  internal var tabBarIconDrawable: Drawable? = null
    private set

  private var unselectedIconDrawable: Drawable? = null
  private var selectedIconDrawable: Drawable? = null

  override var tabBarBadge: String? = null
    set(value) {
      field = value
      onTabBarItemChanged?.invoke()
    }

  override var tabBarButtonTestID: String? = null
    set(value) {
      field = value
      onTabBarItemChanged?.invoke()
    }

  internal var onTabBarItemChanged: (() -> Unit)? = null

  private var needsTabBarIconUpdate = false
  private var needsTabBarSelectedIconUpdate = false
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

  /** The sheet's heights, where an empty list means the default, like no list. */
  internal val sheetDetents: DoubleArray
    get() = sheetAllowedDetents?.takeIf { it.isNotEmpty() } ?: DEFAULT_DETENTS

  private fun checkSheetOptions() {
    val detents = sheetDetents
    require(detents.size <= 3) { "Android sheets can rest at 3 heights at most." }
    require(detents.contentEquals(detents.sorted().toDoubleArray())) { "sheetAllowedDetents must go from lowest to highest." }
    require(detents.all { it > 0 && it <= 1 }) { "sheetAllowedDetents heights must be above 0 and at most 1." }
    val index = sheetInitialDetentIndex?.toInt() ?: return
    require(index == -1 || index in detents.indices) {
      "sheetInitialDetentIndex $index is out of range for ${detents.size} sheet heights."
    }
  }

  override fun setFrame(frame: Frame) {
    // FragmentManager owns screen placement during native transitions.
    nativeState.layoutFrame = frame
  }

  override var sheetAllowedDetents: DoubleArray? = null
    set(value) {
      field = value
      needsSheetUpdate = true
    }

  override var sheetInitialDetentIndex: Double? = null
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

  private var needsSheetUpdate = false

  override fun afterUpdate() {
    nativeState.afterUpdate()
    if (needsSheetUpdate) {
      needsSheetUpdate = false
      checkSheetOptions()
      onOptionsChanged?.invoke()
    }
    if (needsTabBarIconUpdate) {
      needsTabBarIconUpdate = false
      updateTabBarIcon(selected = false)
    }
    if (needsTabBarSelectedIconUpdate) {
      needsTabBarSelectedIconUpdate = false
      updateTabBarIcon(selected = true)
    }
  }

  private fun tabBarImage(selected: Boolean): TabBarImage? {
    return if (selected) tabBarSelectedImage else tabBarImage
  }

  private fun updateTabBarIcon(selected: Boolean) {
    when (val image = tabBarImage(selected)) {
      is TabBarImage.First -> setTabBarIcon(image.value, selected)
      is TabBarImage.Second -> loadTabBarIcon(image.value, selected)
      null -> setTabBarIcon(null, selected)
    }
  }

  private fun loadTabBarIcon(loader: HybridImageLoaderSpec, selected: Boolean) {
    val result = loader.loadImage()
    result.then { image -> onMain { if (isTabBarIcon(loader, selected)) setTabBarIcon(image, selected) } }
    result.catch { error -> onMain { GlobalErrorHandler.reportError(ErrorSource.UI_CALLBACK, error) } }
  }

  // The icon can change while an earlier one is still loading, and that load must not replace it.
  private fun isTabBarIcon(loader: HybridImageLoaderSpec, selected: Boolean): Boolean {
    return when (val image = tabBarImage(selected)) {
      is TabBarImage.Second -> image.value === loader
      is TabBarImage.First, null -> false
    }
  }

  private fun onMain(action: () -> Unit) {
    handler.post { RuntimeResources.whenActive(action) }
  }

  private fun setTabBarIcon(image: HybridImageSpec?, selected: Boolean) {
    val drawable = image?.makeDrawable()
    if (selected) selectedIconDrawable = drawable else unselectedIconDrawable = drawable
    val unselectedIcon = unselectedIconDrawable
    val selectedIcon = selectedIconDrawable
    if (selectedIcon == null) tabBarIconDrawable = unselectedIcon
    else {
      val states = StateListDrawable()
      states.addState(intArrayOf(android.R.attr.state_checked), selectedIcon)
      if (unselectedIcon != null) states.addState(intArrayOf(), unselectedIcon)
      tabBarIconDrawable = states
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
