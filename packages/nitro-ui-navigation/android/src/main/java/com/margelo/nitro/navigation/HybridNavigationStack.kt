package com.margelo.nitro.navigation

import android.content.Context
import android.view.ContextThemeWrapper
import android.view.View
import android.view.ViewGroup
import android.widget.ImageView
import android.widget.LinearLayout
import androidx.activity.OnBackPressedCallback
import androidx.activity.findViewTreeOnBackPressedDispatcherOwner
import androidx.fragment.app.FragmentActivity
import androidx.fragment.app.FragmentContainerView
import androidx.fragment.app.FragmentManager
import androidx.fragment.app.FragmentTransaction
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.transition.ChangeBounds
import androidx.transition.ChangeImageTransform
import androidx.transition.ChangeTransform
import androidx.transition.TransitionSet
import com.google.android.material.appbar.MaterialToolbar
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.callOnUI
import com.margelo.nitro.renderer.*

class HybridNavigationStack
private constructor(
  private val container: LinearLayout,
  private var toolbar: MaterialToolbar,
  private val content: FragmentContainerView,
  override val nativeState: ViewState,
) : HybridNavigationStackSpec(), NativeView, ViewOperations by nativeState, ActivityAttachment {
  private var boundFragment: NitroFragment? = null
  private var parentController: HybridViewController? = null
  private val screens = mutableListOf<HybridNavigationScreen>()
  private val presentedModals = mutableListOf<ModalSheet>()
  private var displayedScreen: HybridNavigationScreen? = null
  private val listeners = mutableSetOf<Callback<(Double) -> Unit>>()
  private val back =
    object : OnBackPressedCallback(false) {
      override fun handleOnBackPressed() {
        val handler = screens.lastOrNull()?.onAndroidBackPress
        if (handler == null) {
          popTopScreen()
        } else {
          handler.callOnUI()
        }
      }
    }
  private fun popTopScreen() {
    if (screens.size <= 1) return
    val removed = screens.removeAt(screens.lastIndex)
    removed.onOptionsChanged = null
    removed.nativeState.parentReference = null
    updateScreens()
    notifyPop(1)
  }

  private fun notifyPop(removedCount: Int) {
    val current = listeners.toList()
    for (listener in current) listener.callOnUI(removedCount.toDouble())
  }

  private val lifecycle = LifecycleEventObserver { _, event ->
    when (event) {
      Lifecycle.Event.ON_START -> {
        listenForBack()
        updateScreens()
      }
      Lifecycle.Event.ON_RESUME -> updateScreens()
      Lifecycle.Event.ON_PAUSE -> back.isEnabled = false
      else -> Unit
    }
  }

  init {
    AndroidHost.register(this)
    nativeState.bind(this)
    androidx.core.view.ViewCompat.setOnApplyWindowInsetsListener(container) { view, insets ->
      val types =
        androidx.core.view.WindowInsetsCompat.Type.systemBars() or
          androidx.core.view.WindowInsetsCompat.Type.displayCutout()
      val bars = insets.getInsets(types)
      if (toolbar.visibility == View.VISIBLE) view.setPadding(bars.left, bars.top, bars.right, 0)
      else view.setPadding(0, 0, 0, 0)
      insets
    }
    toolbar.setNavigationOnClickListener { popTopScreen() }
  }

  override fun attachTo(parent: HybridViewControllerSpec) {
    require(parent is HybridViewController) { "Expected an Android ViewController." }
    check(parentController == null || parentController === parent) {
      "The stack is already attached to another controller."
    }
    if (parentController === parent) return
    parentController = parent
    bindActivity()
  }

  private fun bindActivity() {
    val parent = parentController ?: return
    val previous = boundFragment
    previous?.lifecycle?.removeObserver(lifecycle)
    back.remove()
    boundFragment = parent.fragment
    parent.fragment.lifecycle.addObserver(lifecycle)
    updateScreens()
  }

  // Back goes to the window the stack is in, and a stack inside a modal is in the sheet's window.
  private fun listenForBack() {
    val fragment = boundFragment!!
    val owner = fragment.requireView().findViewTreeOnBackPressedDispatcherOwner()!!
    back.remove()
    owner.onBackPressedDispatcher.addCallback(fragment, back)
  }

  // Switching dark mode recreates the Activity but keeps this stack, so the toolbar is built again from the new theme.
  override fun onActivityAttached(activity: FragmentActivity) {
    val replacement = makeToolbar(AndroidHost.context)
    replacement.setNavigationOnClickListener { popTopScreen() }
    container.removeView(toolbar)
    container.addView(replacement, 0, toolbar.layoutParams)
    toolbar = replacement
    bindActivity()
  }

  override fun onActivityDetached() {
    boundFragment?.lifecycle?.removeObserver(lifecycle)
    boundFragment = null
    displayedScreen = null
    // The sheets close with the old Activity, so the new one opens them again.
    presentedModals.clear()
    back.remove()
  }

  override fun removeFromParent() {
    val parent = parentController ?: return
    if (parent.fragment.isAdded) {
      val manager = parent.fragment.childFragmentManager
      check(!manager.isStateSaved) { "Detach navigation while the Activity is active." }
      val transaction = manager.beginTransaction()
      for (screen in screens) {
        val fragment = screen.fragment
        if (fragment.isAdded) transaction.remove(fragment)
      }
      transaction.commitNow()
    }
    parent.fragment.lifecycle.removeObserver(lifecycle)
    back.remove()
    parentController = null
    displayedScreen = null
  }

  override fun appendChild(child: HybridViewSpec) {
    require(child is HybridNavigationScreen) {
      "NavigationStack only accepts NavigationScreen children."
    }
    screens.remove(child)
    screens.add(child)
    child.nativeState.parentReference = this
    child.onOptionsChanged = ::updateHeader
    updateScreens()
  }

  override fun insertBefore(child: HybridViewSpec, beforeChild: HybridViewSpec) {
    if (child === beforeChild) return
    require(child is HybridNavigationScreen) {
      "NavigationStack only accepts NavigationScreen children."
    }
    require(beforeChild in screens) { "beforeChild does not belong to this stack." }
    screens.remove(child)
    val index = screens.indexOf(beforeChild)
    screens.add(index, child)
    child.nativeState.parentReference = this
    child.onOptionsChanged = ::updateHeader
    updateScreens()
  }

  override fun removeChild(child: HybridViewSpec) {
    // Native back can already have removed this screen before React reconciles it.
    if (child !is HybridNavigationScreen)
      error("NavigationStack only accepts NavigationScreen children.")
    val removed = screens.remove(child)
    child.nativeState.parentReference = null
    child.onOptionsChanged = null
    if (removed) updateScreens()
  }

  // The first screen is always a card, so a modal always has a screen to cover.
  private fun cards() =
    screens.filter { it === screens.first() || it.presentation == ScreenPresentation.CARD }

  private fun updateHeader() {
    val cards = cards()
    val screen = cards.lastOrNull()
    val tint = screen?.headerTintArgb
    toolbar.title = headerTitle(screen?.title ?: "", tint)
    val visibility = if (screen?.headerShown == false) View.GONE else View.VISIBLE
    if (toolbar.visibility != visibility) {
      toolbar.visibility = visibility
      androidx.core.view.ViewCompat.requestApplyInsets(container)
    }
    val canGoBack = cards.size > 1
    val resumed = boundFragment?.lifecycle?.currentState == Lifecycle.State.RESUMED
    back.isEnabled = resumed && (canGoBack || screen?.onAndroidBackPress != null)
    if (canGoBack) {
      toolbar.setNavigationIcon(com.margelo.nitroui.runtime.R.drawable.nitro_arrow_back)
      if (tint != null) toolbar.navigationIcon?.mutate()?.setTint(tint)
    } else toolbar.navigationIcon = null
    for (sheet in presentedModals) {
      sheet.updateHeader()
      sheet.updateSheet()
    }
  }

  // A span colors the title only while a screen sets a tint, so the toolbar's own title color stays the default.
  private fun headerTitle(title: String, tint: Int?): CharSequence {
    if (tint == null) return title
    val styled = android.text.SpannableString(title)
    val span = android.text.style.ForegroundColorSpan(tint)
    styled.setSpan(span, 0, title.length, android.text.Spanned.SPAN_INCLUSIVE_INCLUSIVE)
    return styled
  }

  private fun updateScreens() {
    updateHeader()
    val parent = parentController ?: return
    if (!parent.fragment.isAdded) return
    val manager = parent.fragment.childFragmentManager
    if (manager.isStateSaved) return
    val cards = cards()
    val expected = cards.map { it.fragment }
    val next = cards.lastOrNull()
    val active = next?.fragment
    val previous = displayedScreen
    val transaction = manager.beginTransaction()
    transaction.setReorderingAllowed(true)
    val sharedTransition =
      if (previous != null && next != null && previous !== next && content.isLaidOut) {
        sharedElementTransition(transaction, previous, next)
      } else {
        null
      }
    if (content.isAttachedToWindow)
      transaction.setCustomAnimations(android.R.anim.fade_in, android.R.anim.fade_out)
    for (fragment in manager.fragments) {
      if (fragment.id == content.id && fragment !in expected) transaction.remove(fragment)
    }
    for (fragment in expected) {
      if (!fragment.isAdded) transaction.add(content.id, fragment)
      if (fragment === active) {
        transaction.show(fragment)
        transaction.setMaxLifecycle(fragment, Lifecycle.State.RESUMED)
      } else {
        transaction.hide(fragment)
        transaction.setMaxLifecycle(fragment, Lifecycle.State.STARTED)
      }
    }
    transaction.setPrimaryNavigationFragment(active)
    active?.sharedElementEnterTransition = sharedTransition
    try {
      transaction.commitNow()
      displayedScreen = next
    } finally {
      active?.sharedElementEnterTransition = null
    }
    updateModals(manager)
  }

  private fun updateModals(manager: FragmentManager) {
    val modals = screens.filter { it !== screens.first() && it.presentation == ScreenPresentation.MODAL }
    // Each sheet is its own window, so closing one leaves the sheets above it open.
    val closing = presentedModals.filter { it.screen !in modals }
    for (sheet in closing) sheet.dismiss()
    presentedModals.removeAll(closing)
    val opening = modals.filter { screen -> presentedModals.none { it.screen === screen } }
    for (screen in opening) {
      val sheet = ModalSheet()
      sheet.screen = screen
      sheet.onUserDismiss = { didDismissModal(sheet) }
      sheet.showNow(manager, null)
      presentedModals.add(sheet)
    }
  }

  private fun didDismissModal(sheet: ModalSheet) {
    val index = presentedModals.indexOf(sheet)
    val position = screens.indexOf(sheet.screen)
    while (presentedModals.size > index) presentedModals.removeAt(presentedModals.lastIndex)
    val removed = screens.drop(position)
    for (screen in removed) {
      screen.onOptionsChanged = null
      screen.nativeState.parentReference = null
    }
    while (screens.size > position) screens.removeAt(screens.lastIndex)
    updateHeader()
    notifyPop(removed.size)
  }

  private fun sharedElementTransition(
    transaction: FragmentTransaction,
    previous: HybridNavigationScreen,
    next: HybridNavigationScreen,
  ): TransitionSet? {
    // React owns the back stack, so FragmentManager sees both directions as forward transactions.
    val id = if (previous in screens) next.sharedElementId else previous.sharedElementId
    if (id == null) return null
    val source = previous.findSharedElement(id) ?: return null
    if (source.transitionName == null) return null
    val destination = next.findSharedElement(id) ?: return null
    val destinationName = destination.transitionName ?: return null
    transaction.addSharedElement(source, destinationName)
    val transition = TransitionSet()
    val bounds = ChangeBounds()
    val transform = ChangeTransform()
    transition.addTransition(bounds)
    transition.addTransition(transform)
    if (source is ImageView && destination is ImageView) {
      val imageTransform = ChangeImageTransform()
      transition.addTransition(imageTransform)
    }
    return transition
  }

  override fun addOnPopListener(listener: Callback<(Double) -> Unit>): ListenerSubscription {
    listeners.add(listener)
    val remove: Callback<() -> Unit> =
      Callback.native {
        listeners.remove(listener)
        Unit
      }
    return ListenerSubscription(remove)
  }

  companion object : HybridNavigationStackSpec.Companion {
    override fun constructor(): HybridNavigationStack {
      val context = AndroidHost.context
      val root = LinearLayout(context)
      root.orientation = LinearLayout.VERTICAL
      val toolbar = makeToolbar(context)
      val density = root.resources.displayMetrics.density
      val toolbarHeight = (56 * density).toInt()
      val toolbarLayout =
        LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, toolbarHeight)
      root.addView(toolbar, toolbarLayout)
      val content = FragmentContainerView(context)
      content.id = View.generateViewId()
      val contentLayout = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
      root.addView(content, contentLayout)
      val state = ViewState(root)
      return HybridNavigationStack(root, toolbar, content, state)
    }

    private fun makeToolbar(context: Context): MaterialToolbar {
      val theme = com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar
      return MaterialToolbar(ContextThemeWrapper(context, theme))
    }
  }
}
