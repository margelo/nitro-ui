package com.margelo.nitro.renderer

import android.view.MotionEvent
import android.view.View

interface AndroidGesture {
  fun onTouch(view: View, event: MotionEvent)

  fun cancel()

  fun onClick(): Boolean = false

  fun onLongClick(): Boolean = false
}

class GestureDispatcher(private val view: View, recognizers: Array<HybridGestureRecognizerSpec>) :
  View.OnTouchListener, View.OnAttachStateChangeListener {
  private val handlers: List<AndroidGesture> =
    recognizers.map { recognizer ->
      require(recognizer is AndroidGesture) { "Unsupported Android gesture recognizer." }
      recognizer
    }

  init {
    if (view is GestureHost) view.observeTouch = { event -> onTouch(view, event) }
    else view.setOnTouchListener(this)
    val clickable =
      handlers.any {
        it is HybridTapGestureRecognizer ||
          it is HybridLongPressGestureRecognizer && it.minimumPressDuration == 0.0
      }
    if (clickable) view.setOnClickListener { for (handler in handlers) handler.onClick() }
    val longClickable = handlers.any { it is HybridLongPressGestureRecognizer }
    if (longClickable)
      view.setOnLongClickListener {
        var handled = false
        for (handler in handlers) handled = handler.onLongClick() || handled
        handled
      }
    view.addOnAttachStateChangeListener(this)
  }

  override fun onTouch(v: View, event: MotionEvent): Boolean {
    if (!v.isEnabled) return false
    for (handler in handlers) handler.onTouch(v, event)
    return true
  }

  override fun onViewAttachedToWindow(v: View) {}

  override fun onViewDetachedFromWindow(v: View) {
    for (handler in handlers) handler.cancel()
  }

  fun cancelTaps() {
    for (handler in handlers) if (handler is HybridTapGestureRecognizer) handler.cancel()
  }

  fun detach() {
    for (handler in handlers) handler.cancel()
    if (view is GestureHost) view.observeTouch = null else view.setOnTouchListener(null)
    view.setOnClickListener(null)
    view.setOnLongClickListener(null)
    view.isClickable = false
    view.isLongClickable = false
    view.removeOnAttachStateChangeListener(this)
  }
}
