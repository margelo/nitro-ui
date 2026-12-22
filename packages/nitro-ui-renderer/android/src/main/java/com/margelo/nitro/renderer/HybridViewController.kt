package com.margelo.nitro.renderer

import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import androidx.core.view.ViewCompat
import androidx.activity.OnBackPressedCallback
import androidx.fragment.app.FragmentContainerView
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.callAndForget
import com.margelo.nitro.core.callOnUI

class HybridViewController : HybridViewControllerSpec(), ActivityAttachment {
  var fragment = NitroFragment()
    private set

  private val nativeView = NitroViewGroup(AndroidHost.context)
  private val keyboard = KeyboardInsets(nativeView)
  val rootState = ViewState(nativeView)
  override val view: HybridViewSpec = HybridView(rootState)
  private var lastSafeAreaInsets: EdgeInsets? = null
  private val sizeListeners = mutableSetOf<Callback<(Size) -> Unit>>()
  private val viewRemovedFromWindowListeners = mutableSetOf<Callback<() -> Unit>>()
  private val listeners = mutableSetOf<Callback<(EdgeInsets) -> Unit>>()
  private var presentation: HybridViewController? = null
  private var presenter: HybridViewController? = null
  private var modalContainer: FragmentContainerView? = null
  private var modalBack: OnBackPressedCallback? = null

  init {
    AndroidHost.register(this)
    val size = AndroidHost.viewportSize
    val frame = Frame(0.0, 0.0, size.width, size.height)
    rootState.setFrame(frame)
    fragment.content = nativeView
    nativeView.addOnLayoutChangeListener {
      _,
      left,
      top,
      right,
      bottom,
      oldLeft,
      oldTop,
      oldRight,
      oldBottom ->
      val width = right - left
      val height = bottom - top
      val density = rootState.density.toDouble()
      rootState.layoutFrame =
        Frame(left / density, top / density, width / density, height / density)
      if (width != oldRight - oldLeft || height != oldBottom - oldTop) {
        val size = Size(width / density, height / density)
        val current = sizeListeners.toList()
        for (listener in current) listener.callAndForget(size)
      }
      emitSafeAreaInsets()
      keyboard.onLayout()
    }
    nativeView.addOnAttachStateChangeListener(
      object : View.OnAttachStateChangeListener {
        override fun onViewAttachedToWindow(view: View) = Unit

        // A fragment container detaches a removed fragment's view once its exit animation has ended.
        override fun onViewDetachedFromWindow(view: View) {
          for (listener in viewRemovedFromWindowListeners.toList()) listener.callAndForget()
        }
      },
    )
    ViewCompat.setOnApplyWindowInsetsListener(nativeView) { _, insets ->
      keyboard.onApply(insets)
      nativeView.requestLayout()
      insets
    }
  }

  private fun emitSafeAreaInsets() {
    if (!nativeView.isAttachedToWindow) return
    val value = rootState.safeAreaInsets
    val previous = lastSafeAreaInsets
    val unchanged =
      previous != null &&
        previous.top == value.top &&
        previous.right == value.right &&
        previous.bottom == value.bottom &&
        previous.left == value.left
    if (unchanged) return
    lastSafeAreaInsets = value
    val current = listeners.toList()
    for (listener in current) listener.callAndForget(value)
  }

  override fun onActivityAttached(activity: androidx.fragment.app.FragmentActivity) {
    val configuration = activity.resources.configuration
    nativeView.dispatchConfigurationChanged(configuration)
  }

  override fun onActivityDetached() {
    val parent = nativeView.parent as? ViewGroup
    parent?.removeView(nativeView)
    fragment = NitroFragment()
    fragment.content = nativeView
    modalContainer = null
  }

  override val keyboardInset: Double
    get() = keyboard.inset

  override fun addOnKeyboardInsetChangedListener(listener: Callback<(Double) -> Unit>): ListenerSubscription {
    return keyboard.add(listener)
  }

  override fun addOnSizeChangedListener(listener: Callback<(Size) -> Unit>): ListenerSubscription {
    sizeListeners.add(listener)
    val remove: Callback<() -> Unit> =
      Callback.native {
        sizeListeners.remove(listener)
        Unit
      }
    return ListenerSubscription(remove)
  }

  override val isViewInWindow: Boolean
    get() = nativeView.isAttachedToWindow

  override fun addOnViewRemovedFromWindowListener(listener: Callback<() -> Unit>): ListenerSubscription {
    viewRemovedFromWindowListeners.add(listener)
    val remove: Callback<() -> Unit> =
      Callback.native {
        viewRemovedFromWindowListeners.remove(listener)
        Unit
      }
    return ListenerSubscription(remove)
  }

  override fun addOnSafeAreaInsetsChangedListener(
    listener: Callback<(EdgeInsets) -> Unit>
  ): ListenerSubscription {
    listeners.add(listener)
    val remove: Callback<() -> Unit> =
      Callback.native {
        listeners.remove(listener)
        Unit
      }
    return ListenerSubscription(remove)
  }

  override fun present(
    other: HybridViewControllerSpec,
    animated: Boolean,
    completion: Callback<() -> Unit>,
  ) {
    require(other is HybridViewController) { "Expected an Android ViewController." }
    check(presentation == null && other.presenter == null) {
      "The controller already has a presentation."
    }
    other.presenter = this
    presentation = other
    attachPresentation(other, animated) { completion.callOnUI() }
  }

  private fun attachPresentation(
    other: HybridViewController,
    animated: Boolean,
    completion: () -> Unit,
  ) {
    val activity = AndroidHost.activity
    val host = activity.findViewById<ViewGroup>(android.R.id.content)
    val container = FragmentContainerView(activity)
    container.id = android.view.View.generateViewId()
    val parameters =
      ViewGroup.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.MATCH_PARENT,
      )
    host.addView(container, parameters)
    modalContainer = container
    val transaction = activity.supportFragmentManager.beginTransaction()
    transaction.setReorderingAllowed(true)
    if (animated) {
      other.fragment.onTransitionFinished = completion
      transaction.setCustomAnimations(android.R.anim.fade_in, android.R.anim.fade_out)
    }
    transaction.add(container.id, other.fragment)
    transaction.commitNow()
    val back =
      object : OnBackPressedCallback(true) {
        override fun handleOnBackPressed() {
          val completed: Callback<() -> Unit> = Callback.native {}
          other.dismiss(true, completed)
        }
      }
    modalBack = back
    activity.onBackPressedDispatcher.addCallback(other.fragment, back)
    if (!animated) completion()
  }

  internal fun restorePresentations() {
    val presented = presentation ?: return
    attachPresentation(presented, false) {}
    presented.restorePresentations()
  }

  override fun dismiss(animated: Boolean, completion: Callback<() -> Unit>) {
    val parent = presenter
    if (parent == null) {
      val presented = presentation
      if (presented != null) presented.dismiss(animated, completion) else completion.callOnUI()
      return
    }
    val complete = {
      val container = parent.modalContainer
      val host = container?.parent as? ViewGroup
      host?.removeView(container)
      parent.modalBack?.remove()
      parent.modalBack = null
      parent.modalContainer = null
      parent.presentation = null
      presenter = null
      completion.callOnUI()
    }
    val transaction = AndroidHost.activity.supportFragmentManager.beginTransaction()
    transaction.setReorderingAllowed(true)
    if (animated) {
      fragment.onTransitionFinished = complete
      transaction.setCustomAnimations(android.R.anim.fade_in, android.R.anim.fade_out)
    }
    transaction.remove(fragment)
    transaction.commitNow()
    if (!animated) complete()
  }

  override fun addOnKeyPressedListener(
    key: String,
    modifiers: Array<ModifierKey>,
    onPress: Callback<() -> Unit>,
  ): ListenerSubscription {
    val listener =
      androidx.core.view.ViewCompat.OnUnhandledKeyEventListenerCompat { _, event ->
        val character = event.unicodeChar.toChar()
        val pressed = character.toString()
        val matches =
          modifiers.all { modifier ->
            when (modifier) {
              ModifierKey.COMMAND -> event.isMetaPressed
              ModifierKey.ALTERNATE -> event.isAltPressed
              ModifierKey.CONTROL -> event.isCtrlPressed
              ModifierKey.SHIFT -> event.isShiftPressed
            }
          }
        if (
          event.action == KeyEvent.ACTION_UP && pressed.equals(key, ignoreCase = true) && matches
        ) {
          onPress.callAndForget()
          true
        } else false
      }
    androidx.core.view.ViewCompat.addOnUnhandledKeyEventListener(nativeView, listener)
    val remove: Callback<() -> Unit> =
      Callback.native {
        androidx.core.view.ViewCompat.removeOnUnhandledKeyEventListener(nativeView, listener)
      }
    return ListenerSubscription(remove)
  }

  companion object : HybridViewControllerSpec.Companion {
    override fun constructor() = HybridViewController()
  }
}
