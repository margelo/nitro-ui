package com.margelo.nitro.renderer

import androidx.annotation.Keep
import com.margelo.fastjni.NativePeer

@Keep
class YogaNode(private val measure: Measure? = null) {
  private val state = State.create(measure)
  val pointer: Double = state.pointer()

  @Keep
  fun interface Measure {
    /** Width and height as two float bit patterns packed into one long. */
    fun measure(width: Float, widthMode: Int, height: Float, heightMode: Int): Long
  }

  fun markDirty() = state.markDirty()

  /** top, right, bottom, left (border + padding), overflow hidden. */
  fun readLayout(values: FloatArray) = state.readLayout(values)

  @Keep
  private class State private constructor(handle: Long) : NativePeer(handle) {
    fun pointer(): Double = pointerNative(nativeHandle())

    fun markDirty() = markDirtyNative(nativeHandle())

    fun readLayout(values: FloatArray) = readLayoutNative(nativeHandle(), values)

    private external fun pointerNative(handle: Long): Double

    private external fun markDirtyNative(handle: Long)

    private external fun readLayoutNative(handle: Long, values: FloatArray)

    companion object {
      @JvmStatic external fun create(measure: Measure?): State
    }
  }
}
