package com.margelo.nitro.dev

// Android shows no loading indicator yet.
class HybridDevLoadingView : HybridDevLoadingViewSpec() {
  companion object : HybridDevLoadingViewSpec.Companion {
    override fun showReload() {}

    override fun showRefresh() {}

    override fun hide() {}
  }
}
