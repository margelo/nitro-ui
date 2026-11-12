package com.margelo.nitro.dev

import android.util.Log
import com.margelo.nitro.core.Callback

// Android has no status pill yet, so its messages go to Logcat.
class HybridDevToast : HybridDevToastSpec() {
  companion object : HybridDevToastSpec.Companion {
    override fun show(message: String, symbol: String, onPress: Callback<() -> Unit>?) {
      Log.i(LOG_TAG, message)
    }

    override fun hide() {}
  }
}
