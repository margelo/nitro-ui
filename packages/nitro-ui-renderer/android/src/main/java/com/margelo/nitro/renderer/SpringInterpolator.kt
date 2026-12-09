package com.margelo.nitro.renderer

import android.animation.TimeInterpolator
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.ln
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * The progress of a spring that starts at rest and settles at 1 when the animation's duration ends, like
 * `UIViewPropertyAnimator(duration:dampingRatio:)` on iOS.
 *
 * The natural frequency follows what UIKit does, measured on iOS 27 for damping ratios from 0.02 to 2: an
 * underdamped spring rings down until `ratio * e^(-ratio * ω * duration) / sqrt(1 - ratio²)` is 0.001, ratios above
 * 1 are treated as 1, and a critically damped spring stops 0.1% short of its end. The last 0.1% snaps at the end of
 * the duration, as on iOS. A ratio so close to 0 that the formula has no positive frequency barely moves before it
 * snaps, which is also what UIKit does.
 */
internal class SpringInterpolator(dampingRatio: Double) : TimeInterpolator {
  private val ratio = dampingRatio.coerceAtMost(1.0)

  /** The natural frequency times the duration. */
  private val settlingPhase =
    if (ratio >= 1.0) CRITICAL_SETTLING_PHASE
    else if (ratio <= 0.0) 0.0
    else ln(ratio / (SETTLED_OFFSET * sqrt(1 - ratio * ratio))) / ratio

  private val dampedFrequency = sqrt(1 - ratio * ratio)

  override fun getInterpolation(input: Float): Float {
    if (input >= 1f) return 1f
    if (input <= 0f || settlingPhase <= 0.0) return 0f
    val t = settlingPhase * input
    val offset =
      if (ratio >= 1.0) (1 + t) * exp(-t)
      else exp(-ratio * t) * (cos(dampedFrequency * t) + ratio / dampedFrequency * sin(dampedFrequency * t))
    return (1 - offset).toFloat()
  }

  private companion object {
    const val SETTLED_OFFSET = 0.001

    /** Solves `(1 + t) * e^-t = 0.001`. */
    const val CRITICAL_SETTLING_PHASE = 9.233413476451586
  }
}
