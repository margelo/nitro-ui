package com.margelo.nitro.renderer

import android.os.Build
import androidx.annotation.ChecksSdkIntAtLeast
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.callSync

class HybridApplication : HybridApplicationSpec() {
  companion object : HybridApplicationSpec.Companion {
    private var root: Callback<(HybridWindowSceneSpec) -> HybridWindowSpec>? = null

    @get:ChecksSdkIntAtLeast(api = 31)
    override val supportsShadows: Boolean
      get() = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S

    override fun createView(): HybridContainerViewSpec {
      val view = NitroViewGroup(AndroidHost.context)
      val state = ViewState(view)
      return HybridView(state)
    }

    override fun createTextInput(multiline: Boolean): HybridTextInputSpec =
      HybridTextInput.create(multiline)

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

    fun createWindow(): HybridWindow {
      val callback =
        checkNotNull(root) { "Call Application.registerRoot before creating the Android window." }
      val scene = HybridWindowScene()
      val window = callback.callSync(scene)
      check(window is HybridWindow) { "Expected an Android window." }
      return window
    }

    fun clearRoot() {
      root = null
    }
  }
}
