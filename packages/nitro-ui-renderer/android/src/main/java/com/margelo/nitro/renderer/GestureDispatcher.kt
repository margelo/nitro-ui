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
  internal val view = host.view

  /** The arbiter of the touch these gestures are part of. */
  private var arbiter: TouchArbiter? = null
  private val handlers: List<AndroidGesture> =
    recognizers.map { recognizer ->
      require(recognizer is AndroidGesture) { "Unsupported Android gesture recognizer." }
      recognizer
    }

  private val hasPan = handlers.any { it is HybridPanGestureRecognizer }

  init {
    if (view is GestureHost) view.observeTouch = { event -> onDispatched(event) }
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
    onDispatched(event)
    return true
  }

  /** An event reached the view through normal dispatch. */
  private fun onDispatched(event: MotionEvent) {
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        if (hasPan) {
          arbiter?.leave(this)
          arbiter = TouchArbiter.of(view)
          arbiter?.join(this)
        }
        receive(event)
      }
      MotionEvent.ACTION_MOVE -> {
        val current = arbiter
        val delivered = current != null && current.deliveredEarly && current.contains(this)
        if (delivered) {
          // A pan that began already blocked interception. Android can deliver the remaining moves itself.
          val pending = handlers.any { it is HybridPanGestureRecognizer && it.state == GestureRecognizerState.POSSIBLE }
          if (!pending) leaveTouch()
        } else {
          receive(event)
        }
      }
      // An ancestor that takes the touch sends ACTION_CANCEL through normal dispatch.
      MotionEvent.ACTION_UP,
      MotionEvent.ACTION_CANCEL -> {
        receive(event)
        leaveTouch()
      }
      else -> receive(event)
    }
  }

  /** Hands [event], in the view's coordinates, to the gestures. */
  internal fun receive(event: MotionEvent) {
    if (!view.isEnabled) return
    for (handler in handlers) handler.onTouch(host, event)
  }

  private fun leaveTouch() {
    arbiter?.leave(this)
    arbiter = null
  }

  override fun onViewAttachedToWindow(v: View) {}

  override fun onViewDetachedFromWindow(v: View) {
    leaveTouch()
    for (handler in handlers) handler.cancel(host.owner)
  }

  fun detach() {
    leaveTouch()
    for (handler in handlers) handler.cancel(host.owner)
    if (view is GestureHost) view.observeTouch = null else view.setOnTouchListener(null)
    view.setOnClickListener(null)
    view.setOnLongClickListener(null)
    view.isClickable = false
    view.isLongClickable = false
    view.removeOnAttachStateChangeListener(this)
  }
}
