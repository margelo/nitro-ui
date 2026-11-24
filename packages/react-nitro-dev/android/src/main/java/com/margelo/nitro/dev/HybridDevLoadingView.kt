package com.margelo.nitro.dev

// Nitro calls these synchronous methods on the runtime's main thread.
class HybridDevLoadingView : HybridDevLoadingViewSpec() {
  companion object : HybridDevLoadingViewSpec.Companion {
    override fun showReload() {
      ReloadAnimation.show(ReloadMode.RELOAD)
    }

    override fun showRefresh() {
      ReloadAnimation.show(ReloadMode.REFRESH)
    }

    override fun hide() {
      ReloadAnimation.hide()
    }
  }
}
