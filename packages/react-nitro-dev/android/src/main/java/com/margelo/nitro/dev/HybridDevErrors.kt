package com.margelo.nitro.dev

import android.util.Log
import com.margelo.nitro.core.Callback

// Android has no error sheet yet, so errors go to Logcat.
class HybridDevErrors : HybridDevErrorsSpec() {
  companion object : HybridDevErrorsSpec.Companion {
    override fun setOnReload(onReload: Callback<() -> Unit>?) {}

    override fun configure(serverURL: String) {}

    override fun show(message: String, title: String) {
      Log.e(LOG_TAG, "$title: $message")
    }

    override fun hide() {}

    override fun showBuildError(title: String, message: String) {
      Log.e(LOG_TAG, "$title: $message")
    }

    override fun hideBuildError() {}
  }
}
