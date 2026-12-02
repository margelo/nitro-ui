package com.margelo.nitro.renderer

import android.os.SystemClock
import android.view.GestureDetector
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import kotlin.math.hypot

interface AndroidGesture {
  fun onTouch(host: ViewState, event: MotionEvent)

  fun cancel(view: HybridViewSpec)

  fun onClick(view: HybridViewSpec): Boolean = false

  fun onLongClick(view: HybridViewSpec): Boolean = false
}

class GestureDispatcher(private val host: ViewState, recognizers: Array<HybridGestureRecognizerSpec>) :
  View.OnTouchListener, View.OnAttachStateChangeListener {
  private val view = host.view
  private val handlers: List<AndroidGesture> =
    recognizers.map { recognizer ->
      require(recognizer is AndroidGesture) { "Unsupported Android gesture recognizer." }
      recognizer
    }

  private val taps = handlers.filterIsInstance<HybridTapGestureRecognizer>()
  private var pairedDetector: GestureDetector? = null

  private fun HybridTapGestureRecognizer.matches(tapCount: Double): Boolean =
    isEnabled && numberOfTouchesRequired == 1.0 && numberOfTapsRequired == tapCount

  private fun createPairedDetector(): GestureDetector {
    val listener = object : GestureDetector.SimpleOnGestureListener() {
      private var downX = 0f
      private var downY = 0f
      private var validDouble = false
      private val slop = ViewConfiguration.get(view.context).scaledTouchSlop

      override fun onDown(event: MotionEvent) = true

      override fun onSingleTapConfirmed(event: MotionEvent): Boolean {
        for (tap in taps) if (tap.matches(1.0)) tap.recognizeAt(host, event)
        return true
      }

      override fun onDoubleTapEvent(event: MotionEvent): Boolean {
        when (event.actionMasked) {
          MotionEvent.ACTION_DOWN -> {
            downX = event.x
            downY = event.y
            validDouble = true
          }
          MotionEvent.ACTION_POINTER_DOWN, MotionEvent.ACTION_CANCEL -> validDouble = false
          MotionEvent.ACTION_MOVE -> if (hypot(event.x - downX, event.y - downY) > slop) validDouble = false
          MotionEvent.ACTION_UP -> {
            val duration = event.eventTime - event.downTime
            if (validDouble && duration <= ViewConfiguration.getLongPressTimeout()) {
              for (tap in taps) if (tap.matches(2.0)) tap.recognizeAt(host, event)
            }
          }
        }
        return true
      }
    }
    return GestureDetector(view.context, listener)
  }

  private fun cancelPairedDetector() {
    val detector = pairedDetector ?: return
    pairedDetector = null
    val now = SystemClock.uptimeMillis()
    val cancel = MotionEvent.obtain(now, now, MotionEvent.ACTION_CANCEL, 0f, 0f, 0)
    detector.onTouchEvent(cancel)
    cancel.recycle()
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
    if (event.actionMasked == MotionEvent.ACTION_DOWN && taps.size >= 2) {
      val paired = taps.any { it.matches(1.0) } && taps.any { it.matches(2.0) }
      if (paired && pairedDetector == null) pairedDetector = createPairedDetector()
      if (!paired) cancelPairedDetector()
    }
    val detector = pairedDetector
    detector?.onTouchEvent(event)
    for (handler in handlers) {
      if (detector != null && handler is HybridTapGestureRecognizer &&
        (handler.matches(1.0) || handler.matches(2.0))) continue
      handler.onTouch(host, event)
    }
    return true
  }

  override fun onViewAttachedToWindow(v: View) {}

  override fun onViewDetachedFromWindow(v: View) {
    cancelPairedDetector()
    for (handler in handlers) handler.cancel(host.owner)
  }

  fun detach() {
    cancelPairedDetector()
    for (handler in handlers) handler.cancel(host.owner)
    if (view is GestureHost) view.observeTouch = null else view.setOnTouchListener(null)
    view.setOnClickListener(null)
    view.setOnLongClickListener(null)
    view.isClickable = false
    view.isLongClickable = false
    view.removeOnAttachStateChangeListener(this)
  }
}
