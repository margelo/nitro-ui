package com.margelo.nitro.dev

import android.content.Context
import android.os.Looper
import android.view.View
import android.widget.PopupWindow
import androidx.fragment.app.FragmentActivity
import androidx.fragment.app.FragmentContainerView
import com.margelo.nitro.renderer.AndroidHost
import java.time.Duration
import org.junit.After
import org.junit.Assert.assertSame
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.android.controller.ActivityController
import org.robolectric.annotation.Config
import org.robolectric.annotation.LooperMode

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
@LooperMode(LooperMode.Mode.PAUSED)
class PerformanceMonitorReloadTest {
  private var current: ActivityController<FragmentActivity>? = null

  private fun idle(step: String) {
    try {
      shadowOf(Looper.getMainLooper()).idleFor(Duration.ofMillis(100))
    } catch (error: Throwable) {
      println("OBS EXC at $step: $error")
      for (frame in error.stackTrace.take(18)) println("OBS EXC   $frame")
      throw error
    }
  }

  // Never resumed, so the monitor shows its card without starting frame sampling.
  private fun launch(name: String): FragmentActivity {
    val controller = Robolectric.buildActivity(FragmentActivity::class.java)
    val activity = controller.get()
    activity.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    controller.create().start().postCreate(null).visible()
    val host = FragmentContainerView(activity)
    host.id = View.generateViewId()
    activity.setContentView(host)
    idle("$name content")
    AndroidHost.attach(activity) {}
    current = controller
    idle("$name attach")
    println("OBS $name launched: windowToken=${activity.window.decorView.windowToken != null} state=${activity.lifecycle.currentState}")
    return activity
  }

  private fun recreate(activity: FragmentActivity) {
    val controller = checkNotNull(current)
    controller.stop()
    controller.destroy()
    AndroidHost.detach(activity, preserve = true)
    current = null
    idle("recreate")
  }

  private fun popup(): PopupWindow? {
    val field = PerformanceMonitor::class.java.getDeclaredField("popup")
    field.isAccessible = true
    return field.get(null) as PopupWindow?
  }

  private fun enable(context: Context) {
    context.getSharedPreferences("nitro-ui-dev", Context.MODE_PRIVATE).edit().putBoolean("performanceMonitor", true).commit()
  }

  private fun record(name: String, expected: FragmentActivity, old: FragmentActivity) {
    val popup = popup()
    val owner = popup?.contentView?.context
    println("OBS $name: popupPresent=${popup != null} showing=${popup?.isShowing} attached=${popup?.contentView?.isAttachedToWindow} ownerIsNewActivity=${owner === expected} ownerIsDestroyedActivity=${owner === old} oldDestroyed=${old.isDestroyed}")
  }

  @After fun tearDown() {
    try { PerformanceMonitor.onActivityDetached() } catch (error: Throwable) { println("OBS teardown dismiss: $error") }
    val controller = current
    if (controller != null) {
      val activity = controller.get()
      controller.stop()
      controller.destroy()
      AndroidHost.detach(activity, preserve = false)
    }
    AndroidHost.clearSession()
    current = null
  }

  @Test fun controlRecreationWithoutReloadMovesTheCard() {
    val first = launch("control first")
    enable(first)
    PerformanceMonitor.restore()
    idle("control restore")
    record("control before recreation", first, first)
    recreate(first)
    val second = launch("control second")
    PerformanceMonitor.restore()
    idle("control restore 2")
    record("control after recreation (no reload)", second, first)
    assertSame(second, popup()?.contentView?.context)
  }

  @Test fun recreationAfterAReloadMovesTheCard() {
    val first = launch("reload first")
    enable(first)
    PerformanceMonitor.restore()
    idle("reload restore")
    record("reload before recreation", first, first)
    AndroidHost.clearSession()
    recreate(first)
    val second = launch("reload second")
    PerformanceMonitor.restore()
    idle("reload restore 2")
    record("reload then recreation", second, first)
    assertSame(second, popup()?.contentView?.context)
  }
}
