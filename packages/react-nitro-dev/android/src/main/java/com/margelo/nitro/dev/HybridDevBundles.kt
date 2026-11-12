package com.margelo.nitro.dev

import android.util.Log
import com.margelo.nitro.core.Callback

class HybridDevBundles : HybridDevBundlesSpec() {
  companion object : HybridDevBundlesSpec.Companion {
    override fun getServerURL(): String = checkNotNull(DevSession.serverURL) { "No Debug server is selected." }

    // Android does not save bundles yet.
    override fun isSavedBundle(): Boolean = false

    override fun hasAppBundle(): Boolean = DevSession.appLoaded

    override fun showLauncher(onOpen: Callback<(serverURL: String, useSavedBundle: Boolean) -> Unit>, onClose: Callback<() -> Unit>?) {
      Log.w(LOG_TAG, "The server list is not available on Android yet.")
    }

    override fun openAfterRestart(serverURL: String, useSavedBundle: Boolean) {
      DevSession.pendingServer = serverURL
    }

    override fun hideLauncher() {}
  }
}
