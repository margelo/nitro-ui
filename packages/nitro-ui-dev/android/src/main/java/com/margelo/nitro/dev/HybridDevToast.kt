package com.margelo.nitro.dev

import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.callAndForget

// Nitro calls these synchronous methods on the runtime's main thread.
class HybridDevToast : HybridDevToastSpec() {
  companion object : HybridDevToastSpec.Companion {
    override fun show(message: String, symbol: String, onPress: Callback<() -> Unit>?) {
      Toast.show(message, symbol, onPress?.let { callback -> { callback.callAndForget() } })
    }

    override fun hide() {
      Toast.hide()
    }
  }
}
