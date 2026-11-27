package com.margelo.nitro.renderer

import android.view.MotionEvent

interface GestureHost {
  var observeTouch: ((MotionEvent) -> Unit)?
}

internal inline fun GestureHost.dispatchWithGestures(event: MotionEvent, dispatch: () -> Boolean): Boolean {
  // A descendant can recognize the tap during dispatch and cancel its ancestors before they finish.
  val finishing = event.actionMasked == MotionEvent.ACTION_UP
  if (!finishing) observeTouch?.invoke(event)
  val handled = dispatch()
  if (finishing) observeTouch?.invoke(event)
  return handled || observeTouch != null
}
