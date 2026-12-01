package com.margelo.nitro.renderer

import android.view.View
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsAnimationCompat
import androidx.core.view.WindowInsetsCompat
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.callOnUI

internal class KeyboardInsets(private val view: View) : View.OnAttachStateChangeListener {
  private val listeners = mutableSetOf<Callback<(Double) -> Unit>>()
  private val activeAnimations = mutableSetOf<WindowInsetsAnimationCompat>()
  private val location = IntArray(2)
  private var lastInset = 0.0
  private val ime = WindowInsetsCompat.Type.ime()
  private val bars = WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()

  val inset: Double
    get() {
      if (listeners.isNotEmpty()) return lastInset
      val insets = ViewCompat.getRootWindowInsets(view) ?: return 0.0
      return measure(insets)
    }

  private fun measure(insets: WindowInsetsCompat): Double {
    val keyboard = insets.getInsets(ime).bottom
    if (keyboard == 0 || !view.isAttachedToWindow) return 0.0
    view.getLocationInWindow(location)
    val top = location[1]
    val windowHeight = view.rootView.height
    val safeBottom = minOf(top + view.height, windowHeight - insets.getInsets(bars).bottom)
    val keyboardTop = maxOf(top, windowHeight - keyboard)
    val overlap = maxOf(0, safeBottom - keyboardTop)
    return overlap / view.resources.displayMetrics.density.toDouble()
  }

  private fun emit(next: Double) {
    if (lastInset == next) return
    lastInset = next
    val current = listeners.toList()
    for (listener in current) listener.callOnUI(next)
  }

  fun onApply(insets: WindowInsetsCompat) {
    // Android dispatches the end-state insets between onPrepare and onStart.
    if (listeners.isNotEmpty() && activeAnimations.isEmpty()) emit(measure(insets))
  }

  fun onLayout() {
    if (listeners.isEmpty() || activeAnimations.isNotEmpty()) return
    val insets = ViewCompat.getRootWindowInsets(view) ?: return
    emit(measure(insets))
  }

  override fun onViewAttachedToWindow(view: View) {
    ViewCompat.requestApplyInsets(view)
  }

  override fun onViewDetachedFromWindow(view: View) {
    activeAnimations.clear()
    emit(0.0)
  }

  private val animation = object : WindowInsetsAnimationCompat.Callback(DISPATCH_MODE_CONTINUE_ON_SUBTREE) {
    override fun onPrepare(animation: WindowInsetsAnimationCompat) {
      if (animation.typeMask and ime != 0) activeAnimations.add(animation)
    }

    override fun onProgress(insets: WindowInsetsCompat, runningAnimations: MutableList<WindowInsetsAnimationCompat>): WindowInsetsCompat {
      if (activeAnimations.isNotEmpty()) emit(measure(insets))
      return insets
    }

    override fun onEnd(animation: WindowInsetsAnimationCompat) {
      if (activeAnimations.remove(animation)) onLayout()
    }
  }

  fun add(listener: Callback<(Double) -> Unit>): ListenerSubscription {
    if (listeners.isEmpty()) {
      lastInset = inset
      view.addOnAttachStateChangeListener(this)
      ViewCompat.setWindowInsetsAnimationCallback(view, animation)
    }
    listeners.add(listener)
    val remove: Callback<() -> Unit> = Callback.native {
      listeners.remove(listener)
      if (listeners.isEmpty()) {
        view.removeOnAttachStateChangeListener(this)
        ViewCompat.setWindowInsetsAnimationCallback(view, null)
        activeAnimations.clear()
      }
    }
    return ListenerSubscription(remove)
  }
}
