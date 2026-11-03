package com.margelo.nitro.renderer

import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.callSync

class HybridApplication : HybridApplicationSpec() {
  companion object : HybridApplicationSpec.Companion {
    private var root: Callback<(HybridWindowSceneSpec) -> HybridWindowSpec>? = null

    override fun createView(): HybridViewSpec {
      val view = NitroViewGroup(AndroidHost.context)
      val state = ViewState(view)
      return HybridView(state)
    }

    override fun createTextInput(multiline: Boolean): HybridTextInputSpec =
      throw UnsupportedOperationException("Android TextInput is added in the next feature PR.")

    override fun registerRoot(
      onSceneCreated: Callback<(HybridWindowSceneSpec) -> HybridWindowSpec>
    ) {
      root = onSceneCreated
    }

    override fun reloadRuntime() {
      val reload = checkNotNull(AndroidHost.reload) { "The Android runtime is not attached." }
      // Reload after this JS entry returns so no active JSI handles outlive their VM.
      AndroidHost.activity.window.decorView.post(reload)
    }

    fun createWindow(): HybridWindowSpec {
      val callback =
        checkNotNull(root) { "Call Application.registerRoot before creating the Android window." }
      val scene = HybridWindowScene()
      return callback.callSync(scene)
    }

    fun clearRoot() {
      root = null
    }
  }
}
