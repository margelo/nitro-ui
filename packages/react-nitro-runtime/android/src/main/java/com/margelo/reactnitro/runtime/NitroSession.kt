package com.margelo.reactnitro.runtime

import androidx.lifecycle.ViewModel
import com.margelo.nitro.renderer.AndroidHost
import com.margelo.nitro.renderer.HybridWindowSpec

internal class NitroSession : ViewModel() {
  var runtime: JSRuntime? = null
  var window: HybridWindowSpec? = null

  fun close() {
    runtime?.setActive(false)
    AndroidHost.clearSession()
    runtime?.close()
    runtime = null
    window = null
  }

  override fun onCleared() = close()
}
