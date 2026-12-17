package com.margelo.nitroui.runtime

import androidx.lifecycle.ViewModel
import com.margelo.nitro.renderer.AndroidHost
import com.margelo.nitro.renderer.HybridWindow

internal class NitroSession : ViewModel() {
  var runtime: JSRuntime? = null
  var window: HybridWindow? = null
  var activeBundle: OTABundleDescriptor? = null
  var notifiedForegroundLaunch: Boolean = false

  fun close() {
    runtime?.setActive(false)
    AndroidHost.clearSession()
    runtime?.close()
    runtime = null
    window = null
    activeBundle = null
    notifiedForegroundLaunch = false
  }

  override fun onCleared() = close()
}
