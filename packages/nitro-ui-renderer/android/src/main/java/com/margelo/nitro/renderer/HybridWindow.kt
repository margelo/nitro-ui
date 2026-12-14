package com.margelo.nitro.renderer

import android.view.View
import android.view.ViewGroup
import android.view.ViewTreeObserver
import androidx.core.view.ViewCompat
import androidx.fragment.app.FragmentActivity
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.callAndForget

class HybridWindow
private constructor(
  private val scene: HybridWindowScene,
  private val controller: HybridViewController,
) : HybridWindowSpec(), ActivityAttachment {
  private var isSplashScreenHeld = false
  private var isDisposed = false
  private val sizeListeners = mutableSetOf<Callback<(Size) -> Unit>>()
  private var observedView: View? = null
  private var pendingShowLifecycle: Lifecycle? = null
  private var lastSize = Size(0.0, 0.0)
  private val layoutChangeListener =
    View.OnLayoutChangeListener { view, _, _, _, _, _, _, _, _ ->
      emitSizeIfChanged(view)
    }
  private val showOnStart = LifecycleEventObserver { _, event ->
    if (event == Lifecycle.Event.ON_START) makeKeyAndVisible()
  }

  override val screen: HybridScreenSpec = HybridScreen()

  override val size: Size
    get() {
      val view = observedView ?: return lastSize
      return measureSize(view)
    }

  init {
    AndroidHost.register(this)
    AndroidHost.currentActivityOrNull?.let { attachToContent(it, emit = false) }
  }

  override fun addOnSizeChangedListener(
    listener: Callback<(size: Size) -> Unit>
  ): ListenerSubscription {
    sizeListeners.add(listener)
    val remove: Callback<() -> Unit> =
      Callback.native {
        sizeListeners.remove(listener)
        Unit
      }
    return ListenerSubscription(remove)
  }

  override fun onActivityAttached(activity: FragmentActivity) {
    if (isDisposed) return
    attachToContent(activity, emit = true)
  }

  override fun onActivityDetached() {
    pendingShowLifecycle?.removeObserver(showOnStart)
    pendingShowLifecycle = null
    observedView?.removeOnLayoutChangeListener(layoutChangeListener)
    observedView = null
  }

  fun close() {
    if (isDisposed) return
    isDisposed = true
    AndroidHost.unregister(this)
    pendingShowLifecycle?.removeObserver(showOnStart)
    pendingShowLifecycle = null
    observedView?.removeOnLayoutChangeListener(layoutChangeListener)
    observedView = null
    sizeListeners.clear()
  }

  override fun dispose() {
    close()
    super.dispose()
  }

  private fun attachToContent(activity: FragmentActivity, emit: Boolean) {
    observedView?.removeOnLayoutChangeListener(layoutChangeListener)
    val content = activity.findViewById<View>(android.R.id.content)
    observedView = content
    content.addOnLayoutChangeListener(layoutChangeListener)
    if (emit) {
      emitSizeIfChanged(content)
    } else {
      lastSize = measureSize(content)
    }
  }

  private fun measureSize(view: View): Size {
    val density = view.resources.displayMetrics.density.toDouble()
    return Size(view.width / density, view.height / density)
  }

  private fun emitSizeIfChanged(view: View) {
    val density = view.resources.displayMetrics.density.toDouble()
    val width = view.width / density
    val height = view.height / density
    if (lastSize.width == width && lastSize.height == height) return
    val next = Size(width, height)
    lastSize = next
    val current = sizeListeners.toList()
    for (listener in current) listener.callAndForget(next)
  }

  override fun showSplashScreen(resourceName: String) {
    // Android's launch theme supplies the artwork; the storyboard name is iOS-only.
    isSplashScreenHeld = true
  }

  override fun hideSplashScreen() {
    isSplashScreenHeld = false
  }

  fun shouldKeepSplashScreen(): Boolean {
    if (isSplashScreenHeld) return true
    val view = controller.rootState.view
    if (view.isAttachedToWindow == false || view.isLaidOut == false) return true
    // requestLayout() flags every ancestor, so a layout the next pass will run shows on the root. A descendant's
    // own flag stays set when its parent never lays it out (Compose's frame-rate view on API 35+).
    if (view.visibility != View.GONE && view.isLayoutRequested) return true
    return hasPendingLayout(view)
  }

  private fun hasPendingLayout(view: View): Boolean {
    if (view.visibility == View.GONE) return false
    if (view is NitroViewGroup && view.hasPendingLayout) return true
    if (view is ViewGroup) {
      for (index in 0 until view.childCount) {
        val child = view.getChildAt(index)
        if (hasPendingLayout(child)) return true
      }
    }
    return false
  }

  override fun makeKeyAndVisible() {
    if (isDisposed || controller.fragment.isAdded) return
    val activity = AndroidHost.activity
    // Fragments can't change once the Activity has saved its state, so this waits for its next start.
    if (activity.supportFragmentManager.isStateSaved) {
      pendingShowLifecycle?.removeObserver(showOnStart)
      pendingShowLifecycle = activity.lifecycle
      activity.lifecycle.addObserver(showOnStart)
      return
    }
    pendingShowLifecycle?.removeObserver(showOnStart)
    pendingShowLifecycle = null
    val root = AndroidHost.rootContainer
    val transaction = activity.supportFragmentManager.beginTransaction()
    transaction.replace(root.id, controller.fragment)
    transaction.commitNow()
    controller.restorePresentations()
    applyWindowInsets(root)
    keepFrameUntilSettled(root)
  }

  private fun applyWindowInsets(container: ViewGroup) {
    val insets = ViewCompat.getRootWindowInsets(container)
    if (insets == null) container.requestApplyInsets() else ViewCompat.dispatchApplyWindowInsets(container, insets)
  }

  private fun keepFrameUntilSettled(container: ViewGroup) {
    val observer = container.viewTreeObserver
    val keep = ViewTreeObserver.OnPreDrawListener { false }
    observer.addOnPreDrawListener(keep)
    container.post {
      val current = if (observer.isAlive) observer else container.viewTreeObserver
      current.removeOnPreDrawListener(keep)
    }
  }

  companion object : HybridWindowSpec.Companion {
    override fun constructor(
      scene: HybridWindowSceneSpec,
      rootViewController: HybridViewControllerSpec,
    ): HybridWindow {
      require(scene is HybridWindowScene && rootViewController is HybridViewController) {
        "Expected Android window scene and controller."
      }
      val empty = scene.registeredWindows.isEmpty()
      require(empty) { "Android supports one window per Activity." }
      val window = HybridWindow(scene, rootViewController)
      scene.registeredWindows.add(window)
      return window
    }
  }
}
