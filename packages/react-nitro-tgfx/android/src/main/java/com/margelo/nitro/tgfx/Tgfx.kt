package com.margelo.nitro.tgfx

import com.facebook.soloader.nativeloader.NativeLoader
import com.facebook.soloader.nativeloader.SystemDelegate

/** Public entry points that do not need a React context or a JS runtime. */
object Tgfx {
  /**
   * Loads libNitroTgfx, builds the GPU device and the font table on the render
   * thread, so the first canvas only has to make its window. Call it from
   * `Application.onCreate`; it returns immediately and touches no JSI, so it is
   * safe long before the React host exists. Idempotent.
   */
  @JvmStatic
  fun prewarm() {
    // The natives are linked into React Nitro's runtime library, which otherwise loads with the first JSRuntime. Loaded here the same way, on the caller's thread.
    NativeLoader.initIfUninitialized(SystemDelegate())
    System.loadLibrary("ReactNitroRuntime")
    TgfxRenderThread.handler.post { TgfxNative.prewarm() }
  }
}
