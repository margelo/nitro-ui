package com.margelo.nitro.renderer

import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.callOnUI
import kotlin.math.hypot

class HybridTapGestureRecognizer : HybridTapGestureRecognizerSpec(), AndroidGesture {
  override var numberOfTapsRequired = 1.0
  override var numberOfTouchesRequired = 1.0
  override var onTap: Callback<(HybridTapGestureRecognizerSpec) -> Unit>? = null
  override var isEnabled = true
  override var numberOfTouches = 0.0
    private set

  override var state = GestureRecognizerState.POSSIBLE
    private set

  private var x = 0f
  private var y = 0f
  private var taps = 0
  private var lastUp = 0L
  private var maxTouches = 0

  override fun onTouch(view: View, event: MotionEvent) {
    if (!isEnabled) {
      cancel()
      return
    }
    numberOfTouches = event.pointerCount.toDouble()
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        if (event.eventTime - lastUp > ViewConfiguration.getDoubleTapTimeout()) taps = 0
        state = GestureRecognizerState.POSSIBLE
        x = event.x
        y = event.y
        maxTouches = 1
      }
      MotionEvent.ACTION_POINTER_DOWN -> maxTouches = maxOf(maxTouches, event.pointerCount)
      MotionEvent.ACTION_MOVE -> {
        val distance = hypot(event.x - x, event.y - y)
        val slop = ViewConfiguration.get(view.context).scaledTouchSlop
        if (distance > slop) state = GestureRecognizerState.FAILED
      }
      MotionEvent.ACTION_UP -> {
        val duration = event.eventTime - event.downTime
        if (
          state == GestureRecognizerState.POSSIBLE &&
            duration <= ViewConfiguration.getLongPressTimeout() &&
            maxTouches.toDouble() == numberOfTouchesRequired
        ) {
          taps++
          lastUp = event.eventTime
          if (taps.toDouble() == numberOfTapsRequired) {
            state = GestureRecognizerState.ENDED
            val callback = onTap
            if (callback != null) {
              var ancestor = view.parent
              while (ancestor is View) {
                val state = ancestor.tag as? ViewState
                state?.cancelTaps()
                ancestor = ancestor.parent
              }
              callback.callOnUI(this)
            }
            taps = 0
          }
        }
        numberOfTouches = 0.0
      }
      MotionEvent.ACTION_CANCEL -> cancel()
    }
  }

  override fun onClick(): Boolean {
    if (!isEnabled || numberOfTapsRequired != 1.0 || numberOfTouchesRequired != 1.0) return false
    state = GestureRecognizerState.ENDED
    onTap?.callOnUI(this)
    return true
  }

  override fun cancel() {
    state = GestureRecognizerState.CANCELLED
    numberOfTouches = 0.0
    taps = 0
  }

  companion object : HybridTapGestureRecognizerSpec.Companion {
    override fun constructor() = HybridTapGestureRecognizer()
  }
}
