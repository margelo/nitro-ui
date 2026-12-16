package com.margelo.nitro.renderer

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
class AnimatorSpringProbeTest {
  private val results = mutableListOf<Boolean>()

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

  private fun field(a: HybridAnimator, name: String): Any? {
    val f = HybridAnimator::class.java.getDeclaredField(name)
    f.isAccessible = true
    return f.get(a)
  }

  private fun state(a: HybridAnimator): String {
    val s = field(a, "spring") as SpringAnimation?
    return "progress=${field(a, "progress")} velocity=${field(a, "velocity")} springNull=${s == null} springRunning=${s?.isRunning} result=${field(a, "result")} results=$results"
  }

  private fun plainSpring(tag: String, damping: Float, duration: Double) {
    val dampedRatio = maxOf(damping.toDouble(), 0.05)
    val frequency = 4.6 / (dampedRatio * duration)
    val stiffness = (frequency * frequency).toFloat()
    val holder = FloatValueHolder(0f)
    val s = SpringAnimation(holder)
    s.setMinimumVisibleChange(0.001f)
    val force = SpringForce(1f)
    force.dampingRatio = damping
    force.stiffness = stiffness
    s.spring = force
    s.setStartVelocity(0f)
    var updates = 0
    var ended = false
    var canceledFlag = false
    s.addUpdateListener { _, _, _ -> updates += 1 }
    s.addEndListener { _, canceled, _, _ -> ended = true; canceledFlag = canceled }
    val up0 = SystemClock.uptimeMillis()
    s.start()
    advance(100)
    val e100 = ended
    val v100 = holder.value
    advance(2900)
    println("CONTROL_$tag stiffness=$stiffness endedAfter100=$e100 value100=$v100 endedAfter3000=$ended canceled=$canceledFlag value=${holder.value} running=${s.isRunning} updates=$updates uptimeDelta=${SystemClock.uptimeMillis() - up0}")
    if (s.isRunning) s.cancel()
  }

  @Test fun controlCriticalSpring() = plainSpring("CRIT", 1.0f, 0.1)

  @Test fun controlUnderdampedSpring() = plainSpring("UNDER", 0.5f, 0.1)

  private fun hybrid(tag: String, damping: Double, duration: Double) {
    val changes = Callback.native { -> Unit }
    val a = HybridAnimator.capture(duration, AnimationCurve.LINEAR, damping, changes)
    a.addCompletion(Callback.native { finished: Boolean ->
      results.add(finished)
      Unit
    })
    val up0 = SystemClock.uptimeMillis()
    a.startAnimation(null)
    println("PROBE_${tag}_start ${state(a)}")
    advance(100)
    println("PROBE_${tag}_100 ${state(a)}")
    advance(2900)
    println("PROBE_${tag}_3000 ${state(a)} uptimeDelta=${SystemClock.uptimeMillis() - up0}")
    val beforeStop = results.toList()
    a.stopAnimation(true)
    println("PROBE_${tag}_stopped results=$results")
    assertEquals("$tag completions before stop", listOf(true), beforeStop)
    assertEquals("$tag completions after stop", listOf(true), results.toList())
  }

  @Test fun probeHybridCriticalSpring() = hybrid("HCRIT", 1.0, 0.1)

  @Test fun probeHybridUnderdampedSpring() = hybrid("HUNDER", 0.5, 0.1)

  @Test fun probeHybridSlowCriticalSpring() = hybrid("HSLOW", 1.0, 1.0)
}
