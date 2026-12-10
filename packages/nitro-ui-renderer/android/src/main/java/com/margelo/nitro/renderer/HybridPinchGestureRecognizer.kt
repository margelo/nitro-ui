package com.margelo.nitro.renderer

import android.view.MotionEvent
import android.view.ScaleGestureDetector
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.callOnUI

class HybridPinchGestureRecognizer : HybridPinchGestureRecognizerSpec(), AndroidGesture {
  override var scale = 1.0
    private set
  override var location = Point(0.0, 0.0)
    private set
  override var numberOfTouches = 0.0
    private set
  override var isEnabled = true
  override var state = GestureRecognizerState.POSSIBLE
    private set
  override var onPinch: Callback<(HybridPinchGestureRecognizerSpec, HybridViewSpec) -> Unit>? = null
  private var detector: ScaleGestureDetector? = null

  private fun emit(next: GestureRecognizerState, view: HybridViewSpec) {
    state = next
    onPinch?.callOnUI(this, view)
  }

  private fun createDetector(host: ViewState): ScaleGestureDetector {
    val density = host.density.toDouble()
    val listener = object : ScaleGestureDetector.SimpleOnScaleGestureListener() {
      override fun onScaleBegin(detector: ScaleGestureDetector): Boolean {
        scale = 1.0
        location = Point(detector.focusX / density, detector.focusY / density)
        emit(GestureRecognizerState.BEGAN, host.owner)
        return true
      }

      override fun onScale(detector: ScaleGestureDetector): Boolean {
        scale *= detector.scaleFactor.toDouble()
        location = Point(detector.focusX / density, detector.focusY / density)
        emit(GestureRecognizerState.CHANGED, host.owner)
        return true
      }

      override fun onScaleEnd(detector: ScaleGestureDetector) {
        emit(GestureRecognizerState.ENDED, host.owner)
      }
    }
    return ScaleGestureDetector(host.view.context, listener).apply {
      isQuickScaleEnabled = false
      isStylusScaleEnabled = false
    }
  }

  override fun onTouch(host: ViewState, event: MotionEvent) {
    if (!isEnabled || event.actionMasked == MotionEvent.ACTION_CANCEL) {
      cancel(host.owner)
      return
    }
    numberOfTouches = event.pointerCount.toDouble()
    if (event.actionMasked == MotionEvent.ACTION_DOWN) {
      state = GestureRecognizerState.POSSIBLE
      scale = 1.0
      if (detector == null) detector = createDetector(host)
    }
    if (event.actionMasked == MotionEvent.ACTION_POINTER_DOWN) {
      host.view.parent?.requestDisallowInterceptTouchEvent(true)
    }
    detector?.onTouchEvent(event)
    if (event.actionMasked == MotionEvent.ACTION_UP) {
      numberOfTouches = 0.0
      detector = null
    } else if (event.actionMasked == MotionEvent.ACTION_POINTER_UP) {
      numberOfTouches -= 1.0
    }
  }

  override fun cancel(view: HybridViewSpec) {
    if (state == GestureRecognizerState.BEGAN || state == GestureRecognizerState.CHANGED) {
      emit(GestureRecognizerState.CANCELLED, view)
    }
    detector = null
    numberOfTouches = 0.0
  }

  override fun dispose() {
    onPinch = null
    detector = null
    super.dispose()
  }

  companion object : HybridPinchGestureRecognizerSpec.Companion {
    override fun constructor() = HybridPinchGestureRecognizer()
  }
}
