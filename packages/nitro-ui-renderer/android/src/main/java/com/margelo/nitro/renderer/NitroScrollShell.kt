package com.margelo.nitro.renderer

import android.content.Context
import android.view.MotionEvent
import android.view.ViewGroup
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout

/**
 * The native view of a `ScrollView`. It hosts the scroller so that a refresh indicator can sit above it. Without a
 * refresh control it never pulls, and only the scroller handles touches and children.
 */
internal class NitroScrollShell(context: Context, val scroller: NitroScrollView) : SwipeRefreshLayout(context), GestureHost {
  override var observeTouch: ((MotionEvent) -> Unit)? = null

  override var touchArbiter: TouchArbiter? = null

  var hasRefreshControl = false

  init {
    clipChildren = false
    addView(scroller, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
  }

  // SwipeRefreshLayout starts a pull only when its target cannot scroll up. A disabled scroll pan stops pulls too.
  override fun canChildScrollUp(): Boolean =
    !hasRefreshControl || !scroller.scrollPan.isEnabled || super.canChildScrollUp()

  override fun dispatchTouchEvent(event: MotionEvent): Boolean {
    if (!isEnabled) return false
    return dispatchObserved(event) { super.dispatchTouchEvent(it) }
  }
}
