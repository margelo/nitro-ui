package com.margelo.reactnitro.runtime

import android.content.Context
import android.os.Looper
import com.facebook.jni.HybridData
import com.facebook.soloader.nativeloader.NativeLoader
import com.facebook.soloader.nativeloader.SystemDelegate
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.networking.HybridNetworking

/** A Hermes runtime confined to Android's main Looper. Close it when its session ends. */
class JSRuntime(context: Context) : AutoCloseable {
  private val mHybridData: HybridData

  init {
    checkMainThread()
    HybridNetworking.initialize(context)
    mHybridData = initHybrid()
    updateDisplayScale(context)
    RuntimeResources.setActive(true)
  }

  /** Runs the file at [path], naming it [sourceURL] in stack traces. */
  fun evaluateFile(path: String, sourceURL: String = path): String {
    checkMainThread()
    check(mHybridData.isValid) { "The JavaScript runtime is closed." }
    return evaluateFileNative(path, sourceURL)
  }

  internal fun updateDisplayScale(context: Context) {
    checkMainThread()
    val metrics = context.resources.displayMetrics
    val scale = metrics.density.toDouble()
    setDisplayScaleNative(scale)
  }

  internal fun setActive(active: Boolean) {
    checkMainThread()
    if (mHybridData.isValid) {
      setActiveNative(active)
      RuntimeResources.setActive(active)
    }
  }

  internal fun handleMemoryPressure() {
    checkMainThread()
    if (mHybridData.isValid) handleMemoryPressureNative()
  }

  override fun close() {
    checkMainThread()
    if (!mHybridData.isValid) return
    RuntimeResources.close()
    mHybridData.resetNative()
  }

  private fun checkMainThread() {
    val current = Looper.myLooper()
    val main = Looper.getMainLooper()
    check(current === main) { "Access JSRuntime on the main Looper." }
  }

  private external fun setDisplayScaleNative(scale: Double)

  private external fun setActiveNative(active: Boolean)

  private external fun handleMemoryPressureNative()

  private external fun initHybrid(): HybridData

  private external fun evaluateFileNative(path: String, sourceURL: String): String

  companion object {
    init {
      val delegate = SystemDelegate()
      NativeLoader.initIfUninitialized(delegate)
      System.loadLibrary("ReactNitroRuntime")
    }
  }
}
