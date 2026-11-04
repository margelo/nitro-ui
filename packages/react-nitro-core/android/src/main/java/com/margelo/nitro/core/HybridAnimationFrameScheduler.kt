package com.margelo.nitro.core

import android.os.SystemClock
import android.view.Choreographer

class HybridAnimationFrameScheduler : HybridAnimationFrameSchedulerSpec(), AutoCloseable {
  init {
    RuntimeResources.register(this)
  }

  private val choreographer = Choreographer.getInstance()
  private val origin = SystemClock.uptimeMillis()
  private val callbacks = mutableMapOf<Double, Callback<(Double) -> Unit>>()
  private var nextId = 1.0
  private val frameCallback =
    Choreographer.FrameCallback { nanos ->
      val current = callbacks.toMap()
      callbacks.clear()
      val timestamp = nanos / 1_000_000.0 - origin
      for (callback in current.values) callback.callOnUI(timestamp)
    }

  override fun requestAnimationFrame(callback: Callback<(Double) -> Unit>): Double {
    if (callbacks.isEmpty()) choreographer.postFrameCallback(frameCallback)
    val id = nextId++
    callbacks[id] = callback
    return id
  }

  override fun cancelAnimationFrame(id: Double) {
    callbacks.remove(id)
    if (callbacks.isEmpty()) choreographer.removeFrameCallback(frameCallback)
  }

  override fun close() = dispose()

  override fun dispose() {
    RuntimeResources.unregister(this)
    choreographer.removeFrameCallback(frameCallback)
    callbacks.clear()
    super.dispose()
  }

  companion object : HybridAnimationFrameSchedulerSpec.Companion {
    override fun constructor() = HybridAnimationFrameScheduler()
  }
}
