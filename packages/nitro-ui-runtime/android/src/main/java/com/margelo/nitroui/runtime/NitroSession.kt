package com.margelo.nitroui.runtime

import androidx.lifecycle.ViewModel
import com.margelo.nitro.renderer.AndroidHost
import com.margelo.nitro.renderer.HybridWindow

internal class NitroSession : ViewModel() {
  var runtime: JSRuntime? = null
    set(value) {
      field = value
      if (value != null) running = this
      else if (running === this) running = null
    }
  var window: HybridWindow? = null
  /** The asset [runtime] runs, when it runs the bundled JavaScript. */
  var bundleAsset: String? = null
  /** Whether [runtime] belongs to [NitroApplication], which keeps it when this session ends. */
  var borrowed = false
  /** Whether this session ended by giving its runtime back, so the runtime needs what the Activity would clear. */
  var returned = false

  fun close() {
    runtime?.setActive(false)
    bundleAsset = null
    if (borrowed) {
      val closing = window
      borrowed = false
      returned = true
      runtime = null
      window = null
      NitroApplication.giveBack(closing)
      return
    }
    AndroidHost.clearSession()
    runtime?.close()
    runtime = null
    window = null
  }

  override fun onCleared() = close()

  companion object {
    /** The session whose runtime is running. NitroApplication.start takes its runtime over instead of starting another. */
    var running: NitroSession? = null
      private set
  }
}
