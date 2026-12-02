package com.margelo.nitro.renderer

import android.view.MotionEvent
import android.view.ViewConfiguration
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.callOnUI
import kotlin.math.hypot

class HybridTapGestureRecognizer : HybridTapGestureRecognizerSpec(), AndroidGesture {
  override var numberOfTapsRequired = 1.0
  override var numberOfTouchesRequired = 1.0
  override var onTap: Callback<(HybridTapGestureRecognizerSpec, HybridViewSpec) -> Unit>? = null
  override var isEnabled = true
  override var numberOfTouches = 0.0
    private set

  override var state = GestureRecognizerState.POSSIBLE
    private set

  private var x = 0f
  private var y = 0f
  override var location = Point(0.0, 0.0)
    private set
  private var taps = 0
  private var lastUp = 0L
  private var maxTouches = 0

  override fun onTouch(host: ViewState, event: MotionEvent) {
    if (!isEnabled) {
      cancel(host.owner)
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
        val slop = ViewConfiguration.get(host.view.context).scaledTouchSlop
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
            recognizeAt(host, event)
            taps = 0
          }
        }
        numberOfTouches = 0.0
      }
      MotionEvent.ACTION_CANCEL -> cancel(host.owner)
    }
  }

  internal fun recognizeAt(host: ViewState, event: MotionEvent) {
    val density = host.density.toDouble()
    location = Point(event.x / density, event.y / density)
    numberOfTouches = event.pointerCount.toDouble()
    state = GestureRecognizerState.ENDED
    onTap?.callOnUI(this, host.owner)
    numberOfTouches = 0.0
  }

  override fun onClick(view: HybridViewSpec): Boolean {
    if (!isEnabled || numberOfTapsRequired != 1.0 || numberOfTouchesRequired != 1.0) return false
    val frame = ViewState.of(view).layoutFrame
    location = Point(frame.width / 2, frame.height / 2)
    state = GestureRecognizerState.ENDED
    onTap?.callOnUI(this, view)
    return true
  }

  override fun cancel(view: HybridViewSpec) {
    state = GestureRecognizerState.CANCELLED
    numberOfTouches = 0.0
    taps = 0
  }

  companion object : HybridTapGestureRecognizerSpec.Companion {
    override fun constructor() = HybridTapGestureRecognizer()
  }
}
