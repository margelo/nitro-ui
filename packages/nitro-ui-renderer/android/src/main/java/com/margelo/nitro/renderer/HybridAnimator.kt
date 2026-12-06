package com.margelo.nitro.renderer

import android.animation.Animator
import android.animation.AnimatorListenerAdapter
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
  private val tracks = mutableListOf<AnimationTrack>()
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
      val track = AnimationTrack(state, start, end)
      track.claim()
      tracks.add(track)
      track.apply(0f)
    }
  }

  private fun release() {
    for (track in tracks) track.release()
  }

  private fun apply(fraction: Float) {
    progress = fraction
    for (track in tracks) track.apply(fraction)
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
    next.addListener(
      object : AnimatorListenerAdapter() {
        override fun onAnimationEnd(animation: Animator) = release()
      }
    )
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
    // Pausing cancels the spring, and a paused animation keeps its properties.
    next.addEndListener { _, canceled, _, _ -> if (!canceled) release() }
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
    // Finish before cancelling. Cancelling releases the properties, and then there's nothing left to write.
    if (withoutFinishing != true) {
      prepare()
      apply(1f)
    }
    animator?.cancel()
    spring?.cancel()
    changes = null
    stopped = true
    release()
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

/**
 * One view's part of an animation. The newest animation of a property owns it in [ViewState.animationOwners], and a
 * track writes only the properties it still owns. An older animation that is still running then can't overwrite a
 * newer one every frame and jump back to its own end value when it finishes.
 */
internal class AnimationTrack(
  private val state: ViewState,
  private val start: AnimationSnapshot,
  private val end: AnimationSnapshot,
) {
  private val properties = start.changes(end)

  fun claim() {
    if (properties == 0) return
    val owners = state.animationOwners ?: arrayOfNulls<AnimationTrack>(AnimationSnapshot.PROPERTY_COUNT)
    state.animationOwners = owners
    for (index in owners.indices) {
      if (properties and (1 shl index) != 0) owners[index] = this
    }
  }

  fun release() {
    val owners = state.animationOwners ?: return
    for (index in owners.indices) {
      if (owners[index] === this) owners[index] = null
    }
  }

  fun apply(fraction: Float) {
    val owners = state.animationOwners ?: return
    var owned = 0
    for (index in owners.indices) {
      if (owners[index] === this) owned = owned or (1 shl index)
    }
    if (owned != 0) start.apply(state, end, fraction, owned)
  }
}
