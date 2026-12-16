package com.margelo.nitro.renderer

import android.view.View
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsAnimationCompat
import androidx.core.view.WindowInsetsCompat
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.callOnUI

internal class KeyboardInsets(private val view: View) : View.OnAttachStateChangeListener {
  private val insetListeners = mutableSetOf<Callback<(Double) -> Unit>>()
  private val heightListeners = mutableSetOf<Callback<(Double, Double) -> Unit>>()
  private val activeAnimations = mutableSetOf<WindowInsetsAnimationCompat>()
  private val location = IntArray(2)
  private var lastInset = 0.0
  private var lastHeight = 0.0
  private var lastTargetHeight = 0.0
  private val ime = WindowInsetsCompat.Type.ime()
  private val bars = WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()

  private val isObserved: Boolean
    get() = insetListeners.isNotEmpty() || heightListeners.isNotEmpty()

  val inset: Double
    get() {
      if (isObserved) return lastInset
      val insets = ViewCompat.getRootWindowInsets(view) ?: return 0.0
      return measureInset(insets)
    }

  val height: Double
    get() {
      if (isObserved) return lastHeight
      val insets = ViewCompat.getRootWindowInsets(view) ?: return 0.0
      return measureHeight(insets)
    }

  /** How far the keyboard reaches above `bottom`, a line of the window, in points. Expects `location` to be current. */
  private fun overlap(insets: WindowInsetsCompat, bottom: Int): Double {
    val keyboard = insets.getInsets(ime).bottom
    if (keyboard == 0 || !view.isAttachedToWindow) return 0.0
    val keyboardTop = maxOf(location[1], view.rootView.height - keyboard)
    return maxOf(0, bottom - keyboardTop) / view.resources.displayMetrics.density.toDouble()
  }

  private fun measureInset(insets: WindowInsetsCompat): Double {
    view.getLocationInWindow(location)
    val safeBottom = minOf(location[1] + view.height, view.rootView.height - insets.getInsets(bars).bottom)
    return overlap(insets, safeBottom)
  }

  private fun measureHeight(insets: WindowInsetsCompat): Double {
    view.getLocationInWindow(location)
    return overlap(insets, location[1] + view.height)
  }

  private fun emit(insets: WindowInsetsCompat?) {
    val height = insets?.let(::measureHeight) ?: 0.0
    // While the keyboard animates, the root insets already hold the state it ends in.
    val settled = if (activeAnimations.isEmpty()) null else ViewCompat.getRootWindowInsets(view)
    val targetHeight = settled?.let(::measureHeight) ?: height
    if (lastHeight != height || lastTargetHeight != targetHeight) {
      lastHeight = height
      lastTargetHeight = targetHeight
      val current = heightListeners.toList()
      for (listener in current) listener.callOnUI(height, targetHeight)
    }
    val inset = insets?.let(::measureInset) ?: 0.0
    if (lastInset != inset) {
      lastInset = inset
      val current = insetListeners.toList()
      for (listener in current) listener.callOnUI(inset)
    }
  }

  fun onApply(insets: WindowInsetsCompat) {
    // Android dispatches the end-state insets between onPrepare and onStart.
    if (isObserved && activeAnimations.isEmpty()) emit(insets)
  }

  fun onLayout() {
    if (!isObserved || activeAnimations.isNotEmpty()) return
    val insets = ViewCompat.getRootWindowInsets(view) ?: return
    emit(insets)
  }

  override fun onViewAttachedToWindow(view: View) {
    ViewCompat.requestApplyInsets(view)
  }

  override fun onViewDetachedFromWindow(view: View) {
    activeAnimations.clear()
    emit(null)
  }

  private val animation = object : WindowInsetsAnimationCompat.Callback(DISPATCH_MODE_CONTINUE_ON_SUBTREE) {
    override fun onPrepare(animation: WindowInsetsAnimationCompat) {
      if (animation.typeMask and ime != 0) activeAnimations.add(animation)
    }

    override fun onProgress(insets: WindowInsetsCompat, runningAnimations: MutableList<WindowInsetsAnimationCompat>): WindowInsetsCompat {
      if (activeAnimations.isNotEmpty()) emit(insets)
      return insets
    }

    override fun onEnd(animation: WindowInsetsAnimationCompat) {
      if (activeAnimations.remove(animation)) onLayout()
    }
  }

  fun addInsetListener(listener: Callback<(Double) -> Unit>): ListenerSubscription {
    return add(insetListeners, listener)
  }

  fun addHeightListener(listener: Callback<(Double, Double) -> Unit>): ListenerSubscription {
    return add(heightListeners, listener)
  }

  private fun <Listener> add(listeners: MutableSet<Listener>, listener: Listener): ListenerSubscription {
    if (!isObserved) {
      lastInset = inset
      lastHeight = height
      lastTargetHeight = lastHeight
      view.addOnAttachStateChangeListener(this)
      ViewCompat.setWindowInsetsAnimationCallback(view, animation)
    }
    listeners.add(listener)
    val remove: Callback<() -> Unit> = Callback.native {
      listeners.remove(listener)
      if (!isObserved) {
        view.removeOnAttachStateChangeListener(this)
        ViewCompat.setWindowInsetsAnimationCallback(view, null)
        activeAnimations.clear()
      }
    }
    return ListenerSubscription(remove)
  }
}
