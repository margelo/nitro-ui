package com.margelo.reactnitro.runtime

import android.content.Context
import android.os.Looper
import com.facebook.soloader.nativeloader.NativeLoader
import com.facebook.soloader.nativeloader.SystemDelegate
import com.margelo.fastjni.FastJni
import com.margelo.fastjni.NativePeer
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.networking.HybridNetworking

/** A Hermes runtime confined to Android's main Looper. Close it when its session ends. */
class JSRuntime(context: Context) : AutoCloseable {
  private val state: State
  private var closed = false

  init {
    checkMainThread()
    HybridNetworking.initialize(context)
    state = State.create()
    updateDisplayScale(context)
    RuntimeResources.setActive(true)
  }

  fun evaluateFile(path: String): String {
    checkMainThread()
    check(!closed) { "The JavaScript runtime is closed." }
    return state.evaluateFile(path)
  }

  internal fun updateDisplayScale(context: Context) {
    checkMainThread()
    val metrics = context.resources.displayMetrics
    val scale = metrics.density.toDouble()
    state.setDisplayScale(scale)
  }

  internal fun setActive(active: Boolean) {
    checkMainThread()
    if (!closed) {
      state.setActive(active)
      RuntimeResources.setActive(active)
    }
  }

  internal fun handleMemoryPressure() {
    checkMainThread()
    if (!closed) state.handleMemoryPressure()
  }

  override fun close() {
    checkMainThread()
    if (closed) return
    RuntimeResources.close()
    state.close()
    closed = true
  }

  private fun checkMainThread() {
    val current = Looper.myLooper()
    val main = Looper.getMainLooper()
    check(current === main) { "Access JSRuntime on the main Looper." }
  }

  private class State private constructor(handle: Long) : NativePeer(handle) {
    fun setDisplayScale(scale: Double) = setDisplayScaleNative(nativeHandle(), scale)

    fun setActive(active: Boolean) = setActiveNative(nativeHandle(), active)

    fun handleMemoryPressure() = handleMemoryPressureNative(nativeHandle())

    fun evaluateFile(path: String): String = evaluateFileNative(nativeHandle(), path)

    private external fun setDisplayScaleNative(handle: Long, scale: Double)

    private external fun setActiveNative(handle: Long, active: Boolean)

    private external fun handleMemoryPressureNative(handle: Long)

    private external fun evaluateFileNative(handle: Long, path: String): String

    companion object {
      @JvmStatic external fun create(): State
    }
  }

  companion object {
    init {
      val delegate = SystemDelegate()
      NativeLoader.initIfUninitialized(delegate)
      FastJni.ensureLoaded()
      System.loadLibrary("ReactNitroRuntime")
    }
  }
}
