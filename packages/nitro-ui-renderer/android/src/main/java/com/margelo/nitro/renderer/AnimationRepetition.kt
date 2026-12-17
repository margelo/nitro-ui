package com.margelo.nitro.renderer

import android.animation.ValueAnimator

/** How often an animation plays, from [AnimationOptions]. */
class AnimationRepetition private constructor(private val count: Double, val autoreverses: Boolean) {
  internal fun applyTo(animator: ValueAnimator) {
    animator.repeatCount = if (count.isInfinite()) ValueAnimator.INFINITE else count.toInt() - 1
    animator.repeatMode = if (autoreverses) ValueAnimator.REVERSE else ValueAnimator.RESTART
  }

  companion object {
    val ONCE = AnimationRepetition(1.0, false)

    fun of(options: AnimationOptions?): AnimationRepetition {
      val count = options?.repeatCount ?: 1.0
      val autoreverses = options?.autoreverses ?: false
      val whole = count >= 1 && count <= Int.MAX_VALUE && count % 1.0 == 0.0
      require(count == Double.POSITIVE_INFINITY || whole) {
        "repeatCount must be a whole number from 1 to ${Int.MAX_VALUE}, or Infinity, but was $count."
      }
      if (count == 1.0 && !autoreverses) return ONCE
      return AnimationRepetition(count, autoreverses)
    }
  }
}
