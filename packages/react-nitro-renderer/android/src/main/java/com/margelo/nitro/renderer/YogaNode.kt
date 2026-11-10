package com.margelo.nitro.renderer

import androidx.annotation.Keep
import com.facebook.jni.HybridData

@Keep
class YogaNode(private val measure: Measure? = null) {
  private val mHybridData = initHybrid(measure)
  val pointer: Double = pointerNative()

  @Keep
  fun interface Measure {
    /** Width and height as two float bit patterns packed into one long. */
    fun measure(width: Float, widthMode: Int, height: Float, heightMode: Int): Long
  }

  fun markDirty() = markDirtyNative()

  /** Sets root dimensions in points; Float.NaN leaves an axis content-sized. */
  fun setLayoutConstraints(width: Float, height: Float) = setLayoutConstraintsNative(width, height)

  /** top, right, bottom, left (border + padding), overflow hidden. */
  fun readLayout(values: FloatArray) = readLayoutNative(values)

  private external fun initHybrid(measure: Measure?): HybridData

  private external fun pointerNative(): Double

  private external fun markDirtyNative()

  private external fun setLayoutConstraintsNative(width: Float, height: Float)

  private external fun readLayoutNative(values: FloatArray)
}
