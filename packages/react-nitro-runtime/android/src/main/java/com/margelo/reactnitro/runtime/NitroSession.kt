package com.margelo.reactnitro.runtime

import androidx.lifecycle.ViewModel
import com.margelo.nitro.renderer.AndroidHost
import com.margelo.nitro.renderer.HybridWindow

internal class NitroSession : ViewModel() {
  var runtime: JSRuntime? = null
  var window: HybridWindow? = null

  fun close() {
    runtime?.setActive(false)
    AndroidHost.clearSession()
    runtime?.close()
    runtime = null
    window = null
  }

  override fun onCleared() = close()
}
