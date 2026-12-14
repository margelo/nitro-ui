package com.margelo.nitro.renderer

import android.os.Looper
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

  @Test fun stopReportsFalseOnceAndCancelDoesNotAddTrue() {
    val a = animator(10.0, null)
    record(a)
    a.startAnimation(null)
    advance(100)
    a.stopAnimation(null)
    assertEquals(listOf(false), results)
    advance(1000)
    assertEquals(listOf(false), results)
  }

  @Test fun stopWithoutFinishingReportsFalseOnce() {
    val a = animator(10.0, null)
    record(a)
    a.startAnimation(null)
    advance(100)
    a.stopAnimation(true)
    advance(500)
    assertEquals(listOf(false), results)
  }

  @Test fun stoppedSpringReportsFalseOnce() {
    val a = animator(5.0, 0.5)
    record(a)
    a.startAnimation(null)
    advance(100)
    a.stopAnimation(null)
    advance(500)
    assertEquals(listOf(false), results)
  }

  @Test fun pausedTimedAnimationWaitsForResume() {
    val a = animator(0.1, null)
    record(a)
    a.startAnimation(null)
    advance(32)
    a.pauseAnimation()
    advance(500)
    assertEquals(emptyList<Boolean>(), results)
    a.startAnimation(null)
    advance(600)
    assertEquals(listOf(true), results)
  }

  @Test fun pausedSpringWaitsForResume() {
    val a = animator(0.2, 1.0)
    record(a)
    a.startAnimation(null)
    advance(32)
    a.pauseAnimation()
    advance(1000)
    assertEquals(emptyList<Boolean>(), results)
    a.startAnimation(null)
    advance(3000)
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

  @Test fun stopBeforeStartReportsFalseAndRunsChanges() {
    val a = animator(10.0, null)
    record(a)
    a.stopAnimation(null)
    assertEquals(listOf(false), results)
    assertEquals(1, changesCalls)
  }

  @Test fun stopDuringStartDelayReportsFalseOnce() {
    val a = animator(0.05, null)
    record(a)
    a.startAnimation(1.0)
    advance(100)
    a.stopAnimation(null)
    advance(2000)
    assertEquals(listOf(false), results)
  }
}
