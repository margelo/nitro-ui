package com.margelo.nitro.renderer

import android.animation.ValueAnimator
import android.view.animation.AccelerateDecelerateInterpolator
import android.view.animation.AccelerateInterpolator
import android.view.animation.DecelerateInterpolator
import android.view.animation.LinearInterpolator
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
  private var progress = 0f
  private var stopped = false
  private var scheduled = false
  private val snapshots = mutableListOf<Triple<ViewState, AnimationSnapshot, AnimationSnapshot>>()
  private val begin = Runnable {
    RuntimeResources.whenActive {
      if (scheduled && !stopped) {
        scheduled = false
        prepare()
        start()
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

  private fun start() {
    val next = ValueAnimator.ofFloat(progress, 1f)
    val remainingMillis = (duration * 1000 * (1 - progress)).toLong()
    next.duration = remainingMillis.coerceAtLeast(0)
    next.interpolator =
      if (damping != null) SpringInterpolator(damping)
      else when (curve) {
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

  override fun startAnimation(afterDelay: Double?) {
    check(!stopped) { "The animator has stopped." }
    val delay = afterDelay ?: 0.0
    val finiteDelay = delay.isFinite()
    require(finiteDelay && delay >= 0) { "Animation delay must be finite and nonnegative." }
    if (animator?.isPaused == true) {
      animator?.resume()
      return
    }
    if (animator?.isRunning == true || scheduled) return
    if (changes == null) {
      start()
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
  }

  override fun stopAnimation(withoutFinishing: Boolean?) {
    handler.removeCallbacks(begin)
    scheduled = false
    animator?.cancel()
    if (withoutFinishing != true) {
      prepare()
      apply(1f)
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
