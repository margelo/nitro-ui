package com.margelo.nitro.renderer

import android.content.Context
import android.view.MotionEvent
import android.widget.ScrollView

class NitroScrollView(context: Context) : ScrollView(context), GestureHost {
  override var observeTouch: ((MotionEvent) -> Unit)? = null

  override fun dispatchTouchEvent(event: MotionEvent): Boolean {
    if (!isEnabled) return false
    observeTouch?.invoke(event)
    val handled = super.dispatchTouchEvent(event)
    return handled || observeTouch != null
  }
}
