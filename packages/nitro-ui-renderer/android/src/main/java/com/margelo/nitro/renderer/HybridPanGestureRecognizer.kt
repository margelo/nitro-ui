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
  override var simultaneousWithScrolling = false
  override var onPan: Callback<(HybridPanGestureRecognizerSpec) -> Unit>? = null
  override var isEnabled = true
  override var numberOfTouches = 0.0
    private set

  override var state = GestureRecognizerState.POSSIBLE
    private set

  private var tracker: VelocityTracker? = null
  private var startX = 0f
  private var startY = 0f
  private var dx = 0.0
  private var dy = 0.0
  private var vx = 0.0
  private var vy = 0.0

  // While following, the outermost renderer view delivers the touch after a scroll view below took it.
  private var host: NitroViewGroup? = null
  private var follower: ((MotionEvent) -> Unit)? = null
  private var lostTouch = false

  private fun emit(next: GestureRecognizerState) {
    state = next
    onPan?.callOnUI(this)
  }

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

  override fun onTouch(view: View, event: MotionEvent) {
    if (!isEnabled) {
      cancel()
      return
    }
    if (event.actionMasked == MotionEvent.ACTION_DOWN && simultaneousWithScrolling) follow(view)
    if (event.actionMasked == MotionEvent.ACTION_CANCEL && host?.isDispatchingCancel == false) {
      // A scroll view intercepted the touch. Keep panning with the events the host forwards.
      lostTouch = true
      return
    }
    if (lostTouch) return
    handle(view, event)
  }

  private fun follow(view: View) {
    unfollow()
    var top: NitroViewGroup? = null
    var parent = view.parent
    while (parent != null) {
      if (parent is NitroViewGroup) top = parent
      parent = parent.parent
    }
    val next = top ?: return
    val forward: (MotionEvent) -> Unit = { event -> if (lostTouch) handle(view, event) }
    next.touchFollowers.add(forward)
    host = next
    follower = forward
  }

  private fun unfollow() {
    val current = follower
    if (current != null) host?.touchFollowers?.remove(current)
    host = null
    follower = null
    lostTouch = false
  }

  private fun handle(view: View, event: MotionEvent) {
    numberOfTouches = event.pointerCount.toDouble()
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
        val density = view.resources.displayMetrics.density
        dx = (event.rawX - startX) / density.toDouble()
        dy = (event.rawY - startY) / density.toDouble()
        tracker?.addMovement(event)
        tracker?.computeCurrentVelocity(1000)
        vx = (tracker?.xVelocity ?: 0f) / density.toDouble()
        vy = (tracker?.yVelocity ?: 0f) / density.toDouble()
        if (numberOfTouches < minimumNumberOfTouches || numberOfTouches > maximumNumberOfTouches) {
          cancel()
          return
        }
        val slop = ViewConfiguration.get(view.context).scaledTouchSlop / density
        if (state == GestureRecognizerState.POSSIBLE && hypot(dx, dy) > slop) {
          if (!simultaneousWithScrolling) view.parent?.requestDisallowInterceptTouchEvent(true)
          emit(GestureRecognizerState.BEGAN)
        } else if (state == GestureRecognizerState.BEGAN || state == GestureRecognizerState.CHANGED)
          emit(GestureRecognizerState.CHANGED)
      }
      MotionEvent.ACTION_UP -> {
        if (state == GestureRecognizerState.BEGAN || state == GestureRecognizerState.CHANGED)
          emit(GestureRecognizerState.ENDED)
        else state = GestureRecognizerState.FAILED
        tracker?.recycle()
        tracker = null
        numberOfTouches = 0.0
        unfollow()
      }
      MotionEvent.ACTION_CANCEL -> cancel()
    }
  }

  override fun cancel() {
    if (state == GestureRecognizerState.BEGAN || state == GestureRecognizerState.CHANGED)
      emit(GestureRecognizerState.CANCELLED)
    else state = GestureRecognizerState.FAILED
    tracker?.recycle()
    tracker = null
    numberOfTouches = 0.0
    unfollow()
  }

  companion object : HybridPanGestureRecognizerSpec.Companion {
    override fun constructor() = HybridPanGestureRecognizer()
  }
}
