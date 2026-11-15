package com.margelo.nitro.renderer

import android.view.View
import android.view.ViewGroup
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver

class HybridWindow
private constructor(
  private val scene: HybridWindowScene,
  private val controller: HybridViewController,
) : HybridWindowSpec() {
  private var isSplashScreenHeld = false
  private val showOnStart = LifecycleEventObserver { _, event ->
    if (event == Lifecycle.Event.ON_START) makeKeyAndVisible()
  }

  override val screen: HybridScreenSpec = HybridScreen()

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
    return hasPendingLayout(view)
  }

  private fun hasPendingLayout(view: View): Boolean {
    if (view.visibility == View.GONE) return false
    if (view.isLayoutRequested) return true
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
    if (controller.fragment.isAdded) return
    val activity = AndroidHost.activity
    // Fragments can't change once the Activity has saved its state, so this waits for its next start.
    if (activity.supportFragmentManager.isStateSaved) {
      activity.lifecycle.addObserver(showOnStart)
      return
    }
    activity.lifecycle.removeObserver(showOnStart)
    val container = activity.findViewById<android.view.ViewGroup>(android.R.id.content)
    check(container.childCount == 1) { "The Activity must contain the React Nitro root container." }
    val root = container.getChildAt(0)
    val transaction = activity.supportFragmentManager.beginTransaction()
    transaction.replace(root.id, controller.fragment)
    transaction.commitNow()
    controller.restorePresentations()
    root.requestApplyInsets()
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
