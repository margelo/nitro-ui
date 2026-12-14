package com.margelo.nitro.renderer

import android.animation.Animator
import android.animation.AnimatorListenerAdapter
import android.animation.ValueAnimator
import android.os.Looper
import android.os.SystemClock
import androidx.dynamicanimation.animation.FloatValueHolder
import androidx.dynamicanimation.animation.SpringAnimation
import androidx.dynamicanimation.animation.SpringForce
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.RuntimeResources
import java.time.Duration
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.LooperMode

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
@LooperMode(LooperMode.Mode.PAUSED)
class AnimatorCompletionTest {
  private val results = mutableListOf<Boolean>()
  private var changesCalls = 0

  @Before fun activate() {
    RuntimeResources.setActive(true)
  }

  @After fun close() {
    RuntimeResources.close()
  }

  private fun advance(millis: Long) {
    val looper = shadowOf(Looper.getMainLooper())
    var left = millis
    while (left > 0) {
      looper.idleFor(Duration.ofMillis(16))
      left -= 16
    }
  }

  private fun animator(duration: Double, damping: Double?): HybridAnimator {
    val changes = Callback.native { ->
      changesCalls += 1
      Unit
    }
    return HybridAnimator.capture(duration, AnimationCurve.LINEAR, damping, changes)
  }

  private fun record(animator: HybridAnimator) {
    animator.addCompletion(Callback.native { finished: Boolean ->
      results.add(finished)
      Unit
    })
  }

  // Diagnostic controls: plain framework animators under the same clock.
  @Test fun controlPlainValueAnimator() {
    val v = ValueAnimator.ofFloat(0f, 1f)
    v.duration = 10000
    var ended = false
    v.addListener(object : AnimatorListenerAdapter() {
      override fun onAnimationEnd(animation: Animator) { ended = true }
    })
    val up0 = SystemClock.uptimeMillis()
    v.start()
    val endedAtStart = ended
    advance(100)
    println("CONTROL_VA endedAtStart=$endedAtStart endedAfter100=$ended fraction=${v.animatedFraction} running=${v.isRunning} uptimeDelta=${SystemClock.uptimeMillis() - up0}")
    v.cancel()
  }

  @Test fun controlPlainSpring() {
    val holder = FloatValueHolder(0f)
    val s = SpringAnimation(holder)
    val force = SpringForce(1f)
    force.dampingRatio = 0.5f
    force.stiffness = 3.4f
    s.spring = force
    s.setMinimumVisibleChange(0.001f)
    var ended = false
    var canceledFlag = false
    s.addEndListener { _, canceled, _, _ -> ended = true; canceledFlag = canceled }
    s.start()
    val endedAtStart = ended
    advance(100)
    println("CONTROL_SPRING endedAtStart=$endedAtStart endedAfter100=$ended canceled=$canceledFlag value=${holder.value} running=${s.isRunning}")
    s.cancel()
  }

  @Test fun probeHybridTimedAfter100() {
    val a = animator(10.0, null)
    record(a)
    a.startAnimation(null)
    val atStart = results.toList()
    advance(100)
    println("PROBE_HYBRID_TIMED atStart=$atStart after100=$results")
    a.stopAnimation(true)
  }

  @Test fun timedAnimationReportsFinishedOnce() {
    val a = animator(0.05, null)
    record(a)
    a.startAnimation(null)
    advance(600)
    assertEquals(listOf(true), results)
    a.stopAnimation(null)
    assertEquals(listOf(true), results)
  }

  @Test fun springReportsFinishedOnce() {
    val a = animator(0.1, 1.0)
    record(a)
    a.startAnimation(null)
    advance(3000)
    assertEquals(listOf(true), results)
  }

  @Test fun timedStartDoesNotCompleteSynchronously() {
    val a = animator(10.0, null)
    record(a)
    a.startAnimation(null)
    assertEquals("no completion at start", emptyList<Boolean>(), results)
    a.stopAnimation(true)
  }

  @Test fun springStartDoesNotCompleteSynchronously() {
    val a = animator(5.0, 0.5)
    record(a)
    a.startAnimation(null)
    assertEquals("no completion at start", emptyList<Boolean>(), results)
    a.stopAnimation(true)
  }

  @Test fun stopImmediatelyReportsFalseOnceAndCancelDoesNotAddTrue() {
    val a = animator(10.0, null)
    record(a)
    a.startAnimation(null)
    a.stopAnimation(null)
    assertEquals(listOf(false), results)
    advance(1000)
    assertEquals("after advancing", listOf(false), results)
    assertEquals(1, changesCalls)
  }

  @Test fun stopWithoutFinishingImmediatelyReportsFalseOnce() {
    val a = animator(10.0, null)
    record(a)
    a.startAnimation(null)
    a.stopAnimation(true)
    assertEquals(listOf(false), results)
    advance(1000)
    assertEquals("after advancing", listOf(false), results)
  }

  @Test fun stoppedSpringImmediatelyReportsFalseOnce() {
    val a = animator(5.0, 0.5)
    record(a)
    a.startAnimation(null)
    a.stopAnimation(null)
    assertEquals(listOf(false), results)
    advance(1000)
    assertEquals("after advancing", listOf(false), results)
  }

  @Test fun pausedTimedImmediatelyWaitsForResume() {
    val a = animator(0.2, null)
    record(a)
    a.startAnimation(null)
    a.pauseAnimation()
    advance(500)
    assertEquals("paused", emptyList<Boolean>(), results)
    a.startAnimation(null)
    advance(2000)
    assertEquals(listOf(true), results)
  }

  @Test fun pausedSpringImmediatelyWaitsForResume() {
    val a = animator(1.0, 1.0)
    record(a)
    a.startAnimation(null)
    a.pauseAnimation()
    advance(1000)
    assertEquals("paused", emptyList<Boolean>(), results)
    a.startAnimation(null)
    advance(5000)
    assertEquals(listOf(true), results)
  }

  @Test fun completionsRunInOrder() {
    val a = animator(0.05, null)
    val calls = mutableListOf<String>()
    a.addCompletion(Callback.native { _: Boolean ->
      calls.add("first")
      Unit
    })
    a.addCompletion(Callback.native { _: Boolean ->
      calls.add("second")
      Unit
    })
    a.startAnimation(null)
    advance(600)
    assertEquals(listOf("first", "second"), calls)
  }

  @Test fun lateCompletionRunsImmediatelyOnce() {
    val a = animator(10.0, null)
    a.startAnimation(null)
    a.stopAnimation(null)
    record(a)
    assertEquals(listOf(false), results)
    a.stopAnimation(null)
    assertEquals(listOf(false), results)
  }

  @Test fun stopDuringStartDelayReportsFalseOnce() {
    val a = animator(0.05, null)
    record(a)
    a.startAnimation(1.0)
    advance(100)
    assertEquals("still delayed", emptyList<Boolean>(), results)
    a.stopAnimation(null)
    advance(2000)
    assertEquals(listOf(false), results)
    assertEquals(1, changesCalls)
  }
}
