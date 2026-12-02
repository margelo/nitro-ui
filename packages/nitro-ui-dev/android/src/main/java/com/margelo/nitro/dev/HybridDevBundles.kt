package com.margelo.nitro.dev

import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.callAndForget

// JSRuntime runs JavaScript on the main thread, so Nitro calls these synchronous methods there.
class HybridDevBundles : HybridDevBundlesSpec() {
  companion object : HybridDevBundlesSpec.Companion {
    override fun getServerURL(): String = checkNotNull(DevSession.serverURL) { "No Debug server is selected." }

    override fun isSavedBundle(): Boolean = DevSession.fromCache

    override fun hasAppBundle(): Boolean = DevSession.appLoaded

    override fun showLauncher(onOpen: Callback<(serverURL: String, useSavedBundle: Boolean) -> Unit>, onClose: Callback<() -> Unit>?) {
      Launcher.show({ url, useSavedBundle -> onOpen.callAndForget(url, useSavedBundle) }, onClose?.let { callback -> { callback.callAndForget() } })
    }

    override fun openAfterRestart(serverURL: String, useSavedBundle: Boolean) {
      DevSession.pendingServer = Pair(serverURL, useSavedBundle)
    }

    override fun hideLauncher() {
      Launcher.hide()
    }
  }
}
