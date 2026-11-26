package com.margelo.nitro.renderer

import android.view.MotionEvent
import android.view.View
import android.widget.TextView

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
    if (v is TextView && v.isTextSelectable) {
      val tap = handlers.singleOrNull() as? HybridTapGestureRecognizer
      if (tap?.numberOfTapsRequired == 1.0 && tap.numberOfTouchesRequired == 1.0) {
        // View consumes the first UP to take focus. Focus on DOWN so the first tap also clicks.
        if (event.actionMasked == MotionEvent.ACTION_DOWN && !v.hasFocus()) v.requestFocus()
        return false
      }
    }
    for (handler in handlers) handler.onTouch(v, event)
    return true
  }

  override fun onViewAttachedToWindow(v: View) {}

  override fun onViewDetachedFromWindow(v: View) {
    for (handler in handlers) handler.cancel()
  }

  fun detach() {
    for (handler in handlers) handler.cancel()
    if (view is GestureHost) view.observeTouch = null else view.setOnTouchListener(null)
    view.setOnClickListener(null)
    view.setOnLongClickListener(null)
    val selectable = view is TextView && view.isTextSelectable
    view.isClickable = selectable
    view.isLongClickable = selectable
    view.removeOnAttachStateChangeListener(this)
  }
}
