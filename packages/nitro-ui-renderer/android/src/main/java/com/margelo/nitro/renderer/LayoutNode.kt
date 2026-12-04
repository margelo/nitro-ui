package com.margelo.nitro.renderer

import androidx.annotation.Keep
import com.facebook.jni.HybridData

@Keep
class LayoutNode internal constructor(scale: Float, private val measure: Measure?, owner: ViewState) {
  private val mHybridData = initHybrid(scale, measure, owner)
  val pointer: Double = pointerNative()

  @Keep
  fun interface Measure {
    /** Width and height as two float bit patterns packed into one long. */
    fun measure(width: Float, widthMode: Int, height: Float, heightMode: Int): Long

    /**
     * The distance in points from the top of a content box of this size to the first text baseline.
     * Zero means there is none, so baseline alignment uses the bottom edge.
     */
    fun baseline(width: Float, height: Float): Float = 0f
  }

  fun markDirty() = markDirtyNative()

  fun setScale(scale: Float) = setScaleNative(scale)

  /** Sets root dimensions in points; Float.NaN leaves an axis content-sized. */
  fun setLayoutConstraints(width: Float, height: Float) = setLayoutConstraintsNative(width, height)

  /** The combined border and padding on the top, right, bottom and left edges. */
  fun readInsets(values: FloatArray) = readInsetsNative(values)

  private external fun initHybrid(scale: Float, measure: Measure?, owner: ViewState): HybridData

  private external fun pointerNative(): Double

  private external fun markDirtyNative()

  private external fun setScaleNative(scale: Float)

  private external fun setLayoutConstraintsNative(width: Float, height: Float)

  private external fun readInsetsNative(values: FloatArray)
}
