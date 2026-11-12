package com.margelo.nitro.dev

import android.util.Log
import com.margelo.nitro.core.Callback

class HybridDevMenu : HybridDevMenuSpec() {
  companion object : HybridDevMenuSpec.Companion {
    override fun setOnSwitchServer(onSwitchServer: Callback<() -> Unit>?) {}

    override fun setConnected(isConnected: Boolean) {}

    override fun toggle() {
      Log.w(LOG_TAG, "The dev menu is not available on Android yet.")
    }

    override fun hide() {}
  }
}
