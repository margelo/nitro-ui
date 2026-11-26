package com.margelo.nitro.renderer

import android.content.Context
import android.view.GestureDetector
import android.view.MotionEvent
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import android.widget.ScrollView

class NitroScrollView(context: Context) : ScrollView(context), GestureHost {
  private var keyboardTapDetector: GestureDetector? = null

  var dismissKeyboardOnUnhandledTap: Boolean
    get() = keyboardTapDetector != null
    set(value) {
      if (value == dismissKeyboardOnUnhandledTap) return
      keyboardTapDetector = if (value) createKeyboardTapDetector() else null
    }

  private fun createKeyboardTapDetector(): GestureDetector {
    val listener = object : GestureDetector.SimpleOnGestureListener() {
      override fun onSingleTapUp(event: MotionEvent): Boolean {
        val editor = rootView.findFocus() as? EditText ?: return false
        editor.clearFocus()
        val keyboard = context.getSystemService(InputMethodManager::class.java)
        return keyboard.hideSoftInputFromWindow(editor.windowToken, 0)
      }
    }
    return GestureDetector(context, listener)
  }

  override fun onTouchEvent(event: MotionEvent): Boolean {
    // Android dispatches directly to the scroll view when its children leave the touch unhandled.
    keyboardTapDetector?.onTouchEvent(event)
    return super.onTouchEvent(event)
  }

  override var observeTouch: ((MotionEvent) -> Unit)? = null

  override fun dispatchTouchEvent(event: MotionEvent): Boolean {
    if (!isEnabled) return false
    observeTouch?.invoke(event)
    val handled = super.dispatchTouchEvent(event)
    return handled || observeTouch != null
  }
}
