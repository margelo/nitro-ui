package com.margelo.nitroui.example

import android.content.res.Configuration
import android.os.Bundle
import android.view.View
import android.view.ViewGroup
import android.view.ViewTreeObserver
import android.widget.Toolbar
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.callstack.performanceanalytics.AnalyticsNativeSdk
import com.callstack.performanceanalytics.CallstackPerformanceAnalytics
import com.callstack.performanceanalytics.PerformanceEntry
import com.google.android.material.bottomnavigation.BottomNavigationView
import com.margelo.nitroui.runtime.NitroActivity

/** Watches the real tab bar and stack header drawn by the staged JS fixture. */
class BenchmarkPaintActivity : NitroActivity() {
  private var stopObserving: (() -> Unit)? = null

  override fun onCreate(savedInstanceState: Bundle?) {
    val activityStart = System.nanoTime()
    val startup = createdActivities == 0
    createdActivities += 1
    super.onCreate(savedInstanceState)
    val root = window.decorView
    val observer = root.viewTreeObserver
    val night = resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
    val scheme = if (night == Configuration.UI_MODE_NIGHT_YES) "dark" else "light"
    val location = IntArray(2)
    var firstDrawnAt: Long? = null
    var sawReady = false

    val draw = ViewTreeObserver.OnDrawListener {
      if (sawReady) return@OnDrawListener
      val drawnAt = System.nanoTime()
      val bar = root.shownView { it is BottomNavigationView } as? BottomNavigationView
      val toolbar = root.shownView { it is Toolbar && it.title?.toString() == "Paint benchmark" }
      if (bar == null || toolbar == null || bar.height == 0 || toolbar.height == 0) return@OnDrawListener

      if (firstDrawnAt == null) firstDrawnAt = drawnAt

      val header = toolbar.parent as? View ?: return@OnDrawListener
      val rootInsets = ViewCompat.getRootWindowInsets(root) ?: return@OnDrawListener
      val insetTypes = WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
      val insets = rootInsets.getInsets(insetTypes)
      val menu = bar.menu
      if (menu.size() != 2 || !menu.getItem(0).isChecked) return@OnDrawListener
      val indicatorId = com.google.android.material.R.id.navigation_bar_item_active_indicator_view
      val indicator = bar.shownView { it.id == indicatorId }
      if (indicator == null || indicator.width == 0 || indicator.height == 0) return@OnDrawListener
      if (bar.paddingBottom != insets.bottom || header.paddingTop != insets.top) return@OnDrawListener
      toolbar.getLocationInWindow(location)
      if (location[1] != insets.top) return@OnDrawListener
      header.getLocationInWindow(location)
      val headerBottom = location[1] + header.height
      bar.getLocationInWindow(location)
      if (headerBottom != location[1]) return@OnDrawListener

      sawReady = true
      val firstDraw = checkNotNull(firstDrawnAt)
      // OnDraw cannot remove its own listener. Record after drawing, using the draw's clock.
      root.post {
        val stop = stopObserving ?: return@post
        stop()
        if (startup) {
          val launch = checkNotNull(AnalyticsNativeSdk.getAppStartInfo())
          record("app.lcp", launch.startNanos, drawnAt, scheme)
        } else {
          record("theme.firstDraw", activityStart, firstDraw, scheme)
          record("theme.ready", activityStart, drawnAt, scheme)
        }
        completedPaintActivities += 1
      }
    }
    stopObserving = {
      if (observer.isAlive) observer.removeOnDrawListener(draw)
      stopObserving = null
    }
    observer.addOnDrawListener(draw)
  }

  override fun onDestroy() {
    stopObserving?.invoke()
    super.onDestroy()
  }

  private fun record(name: String, start: Long, end: Long, scheme: String) {
    val durationMs = (end - start) / 1_000_000.0
    val elapsedSinceDrawMs = (System.nanoTime() - end) / 1_000_000.0
    val startTimeMs = System.currentTimeMillis() - elapsedSinceDrawMs - durationMs
    val entry = PerformanceEntry(
      name = name,
      entryType = "measure",
      startTimeMs = startTimeMs,
      durationMs = durationMs,
      dimensions = mapOf("colorScheme" to scheme),
    )
    CallstackPerformanceAnalytics.recordEntry(entry)
  }

  private fun View.shownView(matches: (View) -> Boolean): View? {
    if (!isShown) return null
    if (matches(this)) return this
    if (this is ViewGroup) {
      for (index in 0 until childCount) {
        val child = getChildAt(index)
        val found = child.shownView(matches)
        if (found != null) return found
      }
    }
    return null
  }

  companion object {
    private var createdActivities = 0
    var completedPaintActivities = 0
      private set
  }
}
