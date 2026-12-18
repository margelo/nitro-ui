package com.margelo.nitro.renderer

import android.os.Build
import android.os.CancellationSignal
import android.view.View
import android.view.ViewGroup
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsAnimationCompat
import androidx.core.view.WindowInsetsAnimationControlListenerCompat
import androidx.core.view.WindowInsetsAnimationControllerCompat
import androidx.core.view.WindowInsetsCompat
import androidx.fragment.app.FragmentActivity
import com.margelo.nitro.core.Promise
import com.margelo.nitro.core.resolve
import com.margelo.nitro.core.resolved

internal class KeyboardDismissal(private val activity: FragmentActivity) {
  private val content = activity.findViewById<ViewGroup>(android.R.id.content)
  private val observer = View(activity)
  private val ime = WindowInsetsCompat.Type.ime()
  private val animations = mutableSetOf<WindowInsetsAnimationCompat>()
  private val pending = mutableListOf<Promise<Unit>>()
  private var controlRequest: CancellationSignal? = null
  private var focusToClear: View? = null
  private val timeout = Runnable { finish(IllegalStateException("The keyboard did not finish dismissing.")) }

  init {
    // Observe at the window level without replacing any screen's listener or consuming its insets.
    ViewCompat.setOnApplyWindowInsetsListener(observer) { _, insets ->
      completeIfHidden(insets)
      insets
    }
    ViewCompat.setWindowInsetsAnimationCallback(
      observer,
      object : WindowInsetsAnimationCompat.Callback(DISPATCH_MODE_CONTINUE_ON_SUBTREE) {
        override fun onPrepare(animation: WindowInsetsAnimationCompat) {
          if (animation.typeMask and ime != 0) animations.add(animation)
        }

        override fun onProgress(
          insets: WindowInsetsCompat,
          runningAnimations: MutableList<WindowInsetsAnimationCompat>,
        ): WindowInsetsCompat = insets

        override fun onEnd(animation: WindowInsetsAnimationCompat) {
          if (animations.remove(animation)) completeIfHidden(ViewCompat.getRootWindowInsets(observer))
        }
      },
    )
    content.addView(observer, 0, ViewGroup.LayoutParams(0, 0))
    ViewCompat.requestApplyInsets(observer)
  }

  fun dismiss(animated: Boolean, keepFocus: Boolean): Promise<Unit> {
    val focus = activity.currentFocus?.takeIf { it.onCheckIsTextEditor() }
    val insets = ViewCompat.getRootWindowInsets(observer)
    val visible = insets?.isVisible(ime) == true
    if (!visible && animations.isEmpty() && pending.isEmpty()) {
      if (!keepFocus) focus?.clearFocus()
      return Promise.resolved()
    }

    val promise = Promise<Unit>()
    if (!keepFocus && focus != null) focusToClear = focus
    pending.add(promise)
    if (pending.size > 1) return promise

    observer.postDelayed(timeout, 5_000)
    if (visible || animations.isNotEmpty()) {
      val window = activity.window
      val controller = WindowCompat.getInsetsController(window, window.decorView)
      if (!visible || animated || Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
        controller.hide(ime)
      } else {
        val request = CancellationSignal()
        controlRequest = request
        controller.controlWindowInsetsAnimation(
          ime, -1L, null, request,
          object : WindowInsetsAnimationControlListenerCompat {
            override fun onReady(controller: WindowInsetsAnimationControllerCompat, types: Int) {
              if (controlRequest === request) controller.finish(false)
            }

            override fun onFinished(controller: WindowInsetsAnimationControllerCompat) {
              if (controlRequest !== request) return
              controlRequest = null
              completeIfHidden(ViewCompat.getRootWindowInsets(observer))
            }

            override fun onCancelled(controller: WindowInsetsAnimationControllerCompat?) {
              if (controlRequest !== request) return
              controlRequest = null
              if (activity.hasWindowFocus()) {
                WindowCompat.getInsetsController(window, window.decorView).hide(ime)
                completeIfHidden(ViewCompat.getRootWindowInsets(observer))
              } else {
                finish(IllegalStateException("The window lost focus before the keyboard could dismiss."))
              }
            }
          },
        )
      }
    }
    return promise
  }

  private fun completeIfHidden(insets: WindowInsetsCompat?) {
    if (pending.isNotEmpty() && animations.isEmpty() && controlRequest == null && insets?.isVisible(ime) == false) {
      finish()
    }
  }

  private fun finish(error: Throwable? = null) {
    observer.removeCallbacks(timeout)
    val request = controlRequest
    controlRequest = null
    request?.cancel()
    val promises = pending.toList()
    pending.clear()
    val focus = focusToClear
    focusToClear = null
    if (error == null && focus?.isFocused == true) focus.clearFocus()
    for (promise in promises) {
      if (error == null) promise.resolve()
      else promise.reject(error)
    }
  }

  fun close() {
    finish(IllegalStateException("The window was detached before the keyboard could dismiss."))
    content.removeView(observer)
  }
}

/** Hides the keyboard when the user starts dragging a scrollable view whose mode is `on-drag`. */
internal fun dismissKeyboardForDrag(mode: KeyboardDismissMode) {
  // Android has no interactive dismissal. React Native treats `interactive` as `none` too.
  if (mode != KeyboardDismissMode.ON_DRAG) return
  AndroidHost.keyboardDismissal?.dismiss(animated = true, keepFocus = false)
}
