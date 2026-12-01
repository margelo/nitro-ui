package com.margelo.nitro.renderer

import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.callOnUI
import com.margelo.nitro.core.createMainHandler
import kotlin.math.hypot

class HybridLongPressGestureRecognizer : HybridLongPressGestureRecognizerSpec(), AndroidGesture {
  override var minimumPressDuration = 0.5
  override var allowableMovement = 10.0
  override var numberOfTapsRequired = 0.0
  override var numberOfTouchesRequired = 1.0
  // Android scroll views already intercept a press and cancel it once they start scrolling.
  override var simultaneousWithScrolling = false
  override var onLongPress: Callback<(HybridLongPressGestureRecognizerSpec) -> Unit>? = null
  override var isEnabled = true
  override var numberOfTouches = 0.0
    private set

  override var state = GestureRecognizerState.POSSIBLE
    private set

  private val handler = createMainHandler()
  private var x = 0f
  private var y = 0f
  private var taps = 0
  private var lastUp = 0L
  private val begin = Runnable {
    if (state == GestureRecognizerState.POSSIBLE && numberOfTouches == numberOfTouchesRequired)
      emit(GestureRecognizerState.BEGAN)
  }

  private fun emit(next: GestureRecognizerState) {
    state = next
    onLongPress?.callOnUI(this)
  }

  override fun onTouch(view: View, event: MotionEvent) {
    if (!isEnabled) {
      cancel()
      return
    }
    numberOfTouches = event.pointerCount.toDouble()
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        if (event.eventTime - lastUp > ViewConfiguration.getDoubleTapTimeout()) taps = 0
        x = event.x
        y = event.y
        state = GestureRecognizerState.POSSIBLE
        if (taps.toDouble() == numberOfTapsRequired) {
          val finiteDuration = minimumPressDuration.isFinite()
          require(finiteDuration && minimumPressDuration >= 0) {
            "minimumPressDuration must be finite and nonnegative."
          }
          val delay = (minimumPressDuration * 1000).toLong()
          if (delay == 0L && numberOfTouches == numberOfTouchesRequired) begin.run()
          else handler.postDelayed(begin, delay)
        }
      }
      MotionEvent.ACTION_MOVE -> {
        val movement = hypot(event.x - x, event.y - y) / view.resources.displayMetrics.density
        if (movement > allowableMovement) cancel()
        else if (state == GestureRecognizerState.BEGAN || state == GestureRecognizerState.CHANGED)
          emit(GestureRecognizerState.CHANGED)
      }
      MotionEvent.ACTION_UP -> {
        handler.removeCallbacks(begin)
        if (state == GestureRecognizerState.BEGAN || state == GestureRecognizerState.CHANGED) {
          emit(GestureRecognizerState.ENDED)
          taps = 0
        } else {
          taps++
          lastUp = event.eventTime
          state = GestureRecognizerState.FAILED
        }
        numberOfTouches = 0.0
      }
      MotionEvent.ACTION_POINTER_UP -> cancel()
      MotionEvent.ACTION_CANCEL -> cancel()
    }
  }

  override fun onClick(): Boolean {
    if (minimumPressDuration != 0.0) return false
    return onLongClick()
  }

  override fun onLongClick(): Boolean {
    if (!isEnabled || numberOfTapsRequired != 0.0 || numberOfTouchesRequired != 1.0) return false
    emit(GestureRecognizerState.BEGAN)
    emit(GestureRecognizerState.ENDED)
    return true
  }

  override fun cancel() {
    handler.removeCallbacks(begin)
    if (state == GestureRecognizerState.BEGAN || state == GestureRecognizerState.CHANGED)
      emit(GestureRecognizerState.CANCELLED)
    else state = GestureRecognizerState.FAILED
    numberOfTouches = 0.0
  }

  companion object : HybridLongPressGestureRecognizerSpec.Companion {
    override fun constructor() = HybridLongPressGestureRecognizer()
  }
}
