package com.margelo.nitro.renderer

import android.view.MotionEvent

interface GestureHost {
  var observeTouch: ((MotionEvent) -> Unit)?
}
