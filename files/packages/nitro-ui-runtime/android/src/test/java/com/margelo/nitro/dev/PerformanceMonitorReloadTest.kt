package com.margelo.nitro.dev

import android.content.Context
import android.os.Looper
import android.view.View
import android.widget.PopupWindow
import androidx.fragment.app.FragmentActivity
import androidx.fragment.app.FragmentContainerView
import com.margelo.nitro.renderer.AndroidHost
import java.io.File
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
  private val log = File("/tmp/pm-observations.txt")

  private fun idle() = shadowOf(Looper.getMainLooper()).idle()

  private fun launch(): FragmentActivity {
    val controller = Robolectric.buildActivity(FragmentActivity::class.java)
    val activity = controller.get()
    activity.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    controller.setup()
    val host = FragmentContainerView(activity)
    host.id = View.generateViewId()
    activity.setContentView(host)
    AndroidHost.attach(activity) {}
    current = controller
    idle()
    return activity
  }

  // The order NitroActivity.onDestroy uses for a configuration change.
  private fun recreate(activity: FragmentActivity) {
    val controller = checkNotNull(current)
    controller.pause()
    controller.stop()
    controller.destroy()
    AndroidHost.detach(activity, preserve = true)
    current = null
    idle()
  }

  private fun popup(): PopupWindow? {
    val field = PerformanceMonitor::class.java.getDeclaredField("popup")
    field.isAccessible = true
    return field.get(PerformanceMonitor) as PopupWindow?
  }

  private fun enable(context: Context) {
    context.getSharedPreferences("nitro-ui-dev", Context.MODE_PRIVATE).edit().putBoolean("performanceMonitor", true).commit()
  }

  private fun record(name: String, expected: FragmentActivity, old: FragmentActivity) {
    val popup = popup()
    val owner = popup?.contentView?.context
    log.appendText(
      "$name: popupPresent=${popup != null} showing=${popup?.isShowing} " +
        "ownerIsNewActivity=${owner === expected} ownerIsDestroyedActivity=${owner === old} oldDestroyed=${old.isDestroyed}\n"
    )
  }

  @After fun tearDown() {
    PerformanceMonitor.onActivityDetached()
    val controller = current
    if (controller != null) {
      val activity = controller.get()
      controller.pause()
      controller.stop()
      controller.destroy()
      AndroidHost.detach(activity, preserve = false)
    }
    AndroidHost.clearSession()
    current = null
  }

  @Test fun controlRecreationWithoutReloadMovesTheCard() {
    val first = launch()
    enable(first)
    PerformanceMonitor.restore()
    idle()
    log.appendText("control before rotation: ownerIsFirst=${popup()?.contentView?.context === first} showing=${popup()?.isShowing}\n")
    recreate(first)
    val second = launch()
    PerformanceMonitor.restore()
    idle()
    record("control (rotation, no reload)", second, first)
    assertSame(second, popup()?.contentView?.context)
  }

  @Test fun recreationAfterAReloadMovesTheCard() {
    val first = launch()
    enable(first)
    PerformanceMonitor.restore()
    idle()
    log.appendText("reload case before rotation: ownerIsFirst=${popup()?.contentView?.context === first} showing=${popup()?.isShowing}\n")
    // NitroSession.close() during a Debug reload, before the new client calls setOnSwitchServer.
    AndroidHost.clearSession()
    recreate(first)
    val second = launch()
    // The new client's menu.setOnSwitchServer(...) calls restore().
    PerformanceMonitor.restore()
    idle()
    record("reload then rotation", second, first)
    assertSame(second, popup()?.contentView?.context)
  }
}
