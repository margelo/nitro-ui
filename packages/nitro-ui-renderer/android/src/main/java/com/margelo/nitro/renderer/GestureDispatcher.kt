package com.margelo.nitro.renderer

import android.view.MotionEvent
import android.view.View
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.ErrorSource
import com.margelo.nitro.core.UncaughtErrorReporter
import com.margelo.nitro.core.callSync

interface AndroidGesture {
  fun onTouch(host: ViewState, event: MotionEvent)

  fun cancel(view: HybridViewSpec)

  fun onClick(view: HybridViewSpec): Boolean = false

  fun onLongClick(view: HybridViewSpec): Boolean = false
}

internal fun <G : HybridGestureRecognizerSpec> G.shouldBegin(
  view: HybridViewSpec,
  predicate: Callback<(G, HybridViewSpec) -> Boolean>?,
): Boolean {
  val accepted = try {
    predicate?.callSync(this, view) ?: true
  } catch (error: Throwable) {
    UncaughtErrorReporter.report(ErrorSource.UI_CALLBACK, error)
    false
  }
  return accepted && isEnabled && state == GestureRecognizerState.POSSIBLE
}

class GestureDispatcher(private val host: ViewState, recognizers: Array<HybridGestureRecognizerSpec>) :
  View.OnTouchListener, View.OnAttachStateChangeListener {
  private val view = host.view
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
    if (clickable) view.setOnClickListener { for (handler in handlers) handler.onClick(host.owner) }
    val longClickable = handlers.any { it is HybridLongPressGestureRecognizer }
    if (longClickable)
      view.setOnLongClickListener {
        var handled = false
        for (handler in handlers) handled = handler.onLongClick(host.owner) || handled
        handled
      }
    view.addOnAttachStateChangeListener(this)
  }

  override fun onTouch(v: View, event: MotionEvent): Boolean {
    if (!v.isEnabled) return false
    for (handler in handlers) handler.onTouch(host, event)
    return true
  }

  override fun onViewAttachedToWindow(v: View) {}

  override fun onViewDetachedFromWindow(v: View) {
    for (handler in handlers) handler.cancel(host.owner)
  }

  fun detach() {
    for (handler in handlers) handler.cancel(host.owner)
    if (view is GestureHost) view.observeTouch = null else view.setOnTouchListener(null)
    view.setOnClickListener(null)
    view.setOnLongClickListener(null)
    view.isClickable = false
    view.isLongClickable = false
    view.removeOnAttachStateChangeListener(this)
  }
}
