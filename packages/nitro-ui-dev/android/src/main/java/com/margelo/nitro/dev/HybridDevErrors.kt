package com.margelo.nitro.dev

import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.callAndForget
import java.net.URL

// JSRuntime runs JavaScript on the main thread, so Nitro calls these synchronous methods there.
class HybridDevErrors : HybridDevErrorsSpec() {
  companion object : HybridDevErrorsSpec.Companion {
    override fun setOnReload(onReload: Callback<() -> Unit>?) {
      ErrorSheet.onReload = onReload?.let { callback -> { callback.callAndForget() } }
    }

    override fun configure(serverURL: String) {
      val url = URL(serverURL)
      require((url.protocol == "http" || url.protocol == "https") && url.host.isNotEmpty()) { "Expected an HTTP dev server URL." }
      ErrorSheet.serverURL = serverURL
    }

    override fun show(message: String, title: String) {
      DevErrors.show(message, title)
    }

    override fun hide() {
      ErrorSheet.hide()
    }

    override fun showBuildError(title: String, message: String) {
      DevErrors.showBuildError(message, title)
    }

    override fun hideBuildError() {
      ErrorSheet.hideBuildError()
    }
  }
}
