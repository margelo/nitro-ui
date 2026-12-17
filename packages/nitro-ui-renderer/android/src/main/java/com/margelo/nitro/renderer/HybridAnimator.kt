package com.margelo.nitro.renderer

import android.animation.ValueAnimator
import android.view.animation.AccelerateDecelerateInterpolator
import android.view.animation.AccelerateInterpolator
import android.view.animation.DecelerateInterpolator
import android.view.animation.LinearInterpolator
import androidx.dynamicanimation.animation.FloatValueHolder
import androidx.dynamicanimation.animation.SpringAnimation
import androidx.dynamicanimation.animation.SpringForce
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.core.callSync
import com.margelo.nitro.core.createMainHandler

class HybridAnimator
private constructor(
  private val duration: Double,
  private val curve: AnimationCurve,
  private val damping: Double?,
  private var changes: Callback<() -> Unit>?,
) : HybridAnimatorSpec(), AutoCloseable {
  init {
    RuntimeResources.register(this)
  }

  private val handler = createMainHandler()
  private var animator: ValueAnimator? = null
  private var spring: SpringAnimation? = null
  private var progress = 0f
  private var velocity = 0f
  private var stopped = false
  private var scheduled = false
  private val snapshots = mutableListOf<Triple<ViewState, AnimationSnapshot, AnimationSnapshot>>()
  private val begin = Runnable {
    RuntimeResources.whenActive {
      if (scheduled && !stopped) {
        scheduled = false
        prepare()
        if (damping == null || duration == 0.0) startTimed() else startSpring()
      }
    }
  }

  private fun prepare() {
    val callback = changes ?: return
    check(capturing == null) { "Nested animation capture is not supported on Android." }
    val before = linkedMapOf<ViewState, AnimationSnapshot>()
    capturing = before
    try {
      callback.callSync()
    } finally {
      capturing = null
      changes = null
    }
    for ((state, start) in before) {
      val end = AnimationSnapshot.read(state)
      val snapshot = Triple(state, start, end)
      snapshots.add(snapshot)
      start.apply(state, end, 0f)
    }
  }

  private fun apply(fraction: Float) {
    progress = fraction
    for ((state, start, end) in snapshots) start.apply(state, end, fraction)
  }

  private fun startTimed() {
    val next = ValueAnimator.ofFloat(progress, 1f)
    val remainingMillis = (duration * 1000 * (1 - progress)).toLong()
    next.duration = remainingMillis.coerceAtLeast(0)
    next.interpolator =
      when (curve) {
        AnimationCurve.LINEAR -> LinearInterpolator()
        AnimationCurve.EASEIN -> AccelerateInterpolator()
        AnimationCurve.EASEOUT -> DecelerateInterpolator()
        AnimationCurve.EASEINOUT -> AccelerateDecelerateInterpolator()
      }
    next.addUpdateListener {
      val value = it.animatedValue as Float
      apply(value)
    }
    animator = next
    next.start()
  }

  private fun startSpring() {
    val force = SpringForce(1f)
    val ratio = checkNotNull(damping)
    force.dampingRatio = ratio.toFloat()
    // Treat duration as a settling-time hint. Android springs finish at rest.
    val dampedRatio = maxOf(ratio, 0.05)
    val frequency = 4.6 / (dampedRatio * duration)
    val stiffness = (frequency * frequency).toFloat()
    force.stiffness = stiffness.coerceAtLeast(0.01f)
    val holder = FloatValueHolder(progress)
    val next = SpringAnimation(holder)
    next.setMinimumVisibleChange(0.001f)
    next.spring = force
    next.setStartVelocity(velocity)
    next.addUpdateListener { _, value, speed ->
      velocity = speed
      apply(value)
    }
    spring = next
    next.start()
  }

  override fun startAnimation(afterDelay: Double?) {
    check(!stopped) { "The animator has stopped." }
    val delay = afterDelay ?: 0.0
    val finiteDelay = delay.isFinite()
    require(finiteDelay && delay >= 0) { "Animation delay must be finite and nonnegative." }
    if (animator?.isPaused == true) {
      animator?.resume()
      return
    }
    if (animator?.isRunning == true || spring?.isRunning == true || scheduled) return
    if (changes == null) {
      if (damping == null) startTimed() else startSpring()
    } else {
      scheduled = true
      if (delay == 0.0) begin.run()
      else {
        val delayMillis = (delay * 1000).toLong()
        handler.postDelayed(begin, delayMillis)
      }
    }
  }

  override fun pauseAnimation() {
    handler.removeCallbacks(begin)
    scheduled = false
    animator?.pause()
    spring?.cancel()
  }

  override fun stopAnimation(withoutFinishing: Boolean?) {
    handler.removeCallbacks(begin)
    scheduled = false
    animator?.cancel()
    spring?.cancel()
    if (withoutFinishing != true) {
      prepare()
      apply(1f)
    } else {
      // The views stay where the animation left them until the next layout pass places them at their frames.
      for ((state, start, end) in snapshots) if (start.frame != end.frame) state.animatedFrame = null
    }
    changes = null
    stopped = true
    RuntimeResources.unregister(this)
  }

  override fun close() = dispose()

  override fun dispose() {
    stopAnimation(true)
    super.dispose()
  }

  companion object : HybridAnimatorSpec.Companion {
    private var capturing: MutableMap<ViewState, AnimationSnapshot>? = null

    internal fun record(state: ViewState) {
      val transaction = capturing ?: return
      if (state !in transaction) transaction[state] = AnimationSnapshot.read(state)
    }

    fun capture(
      duration: Double,
      curve: AnimationCurve,
      damping: Double?,
      animations: Callback<() -> Unit>,
    ): HybridAnimator {
      val finiteDuration = duration.isFinite()
      require(finiteDuration && duration >= 0) {
        "Animation duration must be finite and nonnegative."
      }
      val finiteDamping = damping?.isFinite()
      require(damping == null || finiteDamping == true && damping >= 0) {
        "Spring damping must be finite and nonnegative."
      }
      return HybridAnimator(duration, curve, damping, animations)
    }
  }
}
