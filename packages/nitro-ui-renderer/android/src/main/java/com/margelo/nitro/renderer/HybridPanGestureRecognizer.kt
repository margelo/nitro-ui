package com.margelo.nitro.renderer

import android.view.MotionEvent
import android.view.VelocityTracker
import android.view.View
import android.view.ViewConfiguration
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.callOnUI
import kotlin.math.hypot

class HybridPanGestureRecognizer : HybridPanGestureRecognizerSpec(), AndroidGesture {
  override var maximumNumberOfTouches = Double.MAX_VALUE
  override var minimumNumberOfTouches = 1.0
  override var gestureRecognizerShouldBegin: Callback<(HybridPanGestureRecognizerSpec, HybridViewSpec) -> Boolean>? = null
  override var onPan: Callback<(HybridPanGestureRecognizerSpec, HybridViewSpec) -> Unit>? = null
  override var isEnabled = true
  override var numberOfTouches = 0.0
    private set

  override var state = GestureRecognizerState.POSSIBLE
    private set

  private val touch = GestureLocation()
  private var tracker: VelocityTracker? = null
  private var startX = 0f
  private var startY = 0f
  private var dx = 0.0
  private var dy = 0.0
  private var vx = 0.0
  private var vy = 0.0

  private fun emit(next: GestureRecognizerState, view: HybridViewSpec) {
    state = next
    onPan?.callOnUI(this, view)
  }

  override fun location(inView: HybridViewSpec) = touch.locate(inView)

  override fun translation(inParent: HybridViewSpec) = mapVector(inParent, dx, dy)

  override fun velocity(inParent: HybridViewSpec) = mapVector(inParent, vx, vy)

  private fun mapVector(parent: HybridViewSpec, x: Double, y: Double): Point {
    var native: View? = ViewState.of(parent).view
    var scaleX = 1.0
    var scaleY = 1.0
    while (native != null) {
      scaleX *= native.scaleX
      scaleY *= native.scaleY
      native = native.parent as? View
    }
    require(scaleX != 0.0 && scaleY != 0.0) {
      "Cannot resolve gesture coordinates in a view with zero scale."
    }
    return Point(x / scaleX, y / scaleY)
  }

  override fun onTouch(host: ViewState, event: MotionEvent) {
    if (!isEnabled) {
      cancel(host.owner)
      return
    }
    numberOfTouches = event.pointerCount.toDouble()
    touch.update(host.view, event)
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        tracker?.recycle()
        tracker = VelocityTracker.obtain()
        tracker?.addMovement(event)
        startX = event.rawX
        startY = event.rawY
        dx = 0.0
        dy = 0.0
        state = GestureRecognizerState.POSSIBLE
      }
      MotionEvent.ACTION_MOVE -> {
        val view = host.view
        val density = view.resources.displayMetrics.density
        dx = (event.rawX - startX) / density.toDouble()
        dy = (event.rawY - startY) / density.toDouble()
        tracker?.addMovement(event)
        tracker?.computeCurrentVelocity(1000)
        vx = (tracker?.xVelocity ?: 0f) / density.toDouble()
        vy = (tracker?.yVelocity ?: 0f) / density.toDouble()
        if (numberOfTouches < minimumNumberOfTouches || numberOfTouches > maximumNumberOfTouches) {
          cancel(host.owner)
          return
        }
        val slop = ViewConfiguration.get(view.context).scaledTouchSlop / density
        if (state == GestureRecognizerState.POSSIBLE && hypot(dx, dy) > slop) {
          val accepted = shouldBegin(host.owner, gestureRecognizerShouldBegin)
          if (!accepted) {
            state = GestureRecognizerState.FAILED
            return
          }
          view.parent?.requestDisallowInterceptTouchEvent(true)
          emit(GestureRecognizerState.BEGAN, host.owner)
        } else if (state == GestureRecognizerState.BEGAN || state == GestureRecognizerState.CHANGED)
          emit(GestureRecognizerState.CHANGED, host.owner)
      }
      MotionEvent.ACTION_UP -> {
        if (state == GestureRecognizerState.BEGAN || state == GestureRecognizerState.CHANGED)
          emit(GestureRecognizerState.ENDED, host.owner)
        else state = GestureRecognizerState.FAILED
        tracker?.recycle()
        tracker = null
        numberOfTouches = 0.0
      }
      MotionEvent.ACTION_CANCEL -> cancel(host.owner)
    }
  }

  override fun cancel(view: HybridViewSpec) {
    if (state == GestureRecognizerState.BEGAN || state == GestureRecognizerState.CHANGED)
      emit(GestureRecognizerState.CANCELLED, view)
    else state = GestureRecognizerState.FAILED
    tracker?.recycle()
    tracker = null
    numberOfTouches = 0.0
  }

  override fun dispose() {
    gestureRecognizerShouldBegin = null
    onPan = null
    isEnabled = false
    tracker?.recycle()
    tracker = null
    super.dispose()
  }

  companion object : HybridPanGestureRecognizerSpec.Companion {
    override fun constructor() = HybridPanGestureRecognizer()
  }
}
