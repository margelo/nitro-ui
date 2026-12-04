package com.margelo.nitro.core

import android.os.Handler
import android.os.Looper

internal fun createMainHandler(): Handler {
  val looper = Looper.getMainLooper()
  return Handler(looper)
}
