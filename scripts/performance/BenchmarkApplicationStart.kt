package com.margelo.nitroui.example

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Process
import android.os.SystemClock
import android.view.View
import android.view.ViewGroup
import android.view.inspector.WindowInspector
import android.widget.TextView
import com.margelo.nitro.storage.StorageModule
import org.json.JSONObject

/**
 * Starts the app's JavaScript with `NitroApplication.start` in a process this broadcast created, which has no
 * Activity, and reports how long the start took. With the `state` extra it reports what the host checks after it
 * opened the Activity: the process, whether JavaScript runs and whether a window shows content.
 */
class BenchmarkApplicationStart : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    // The staged benchmark also builds on revisions older than NitroApplication, so the class is looked up by name.
    val type = try {
      Class.forName("com.margelo.nitroui.runtime.NitroApplication")
    } catch (missing: ClassNotFoundException) {
      return
    }
    val application = type.getField("INSTANCE").get(null)
    val report = JSONObject()
    report.put("pid", Process.myPid())
    if (intent.getBooleanExtra("state", false)) {
      val roots = WindowInspector.getGlobalWindowViews()
      val shown = roots.any { root -> root.hasWindowFocus() && hasLaidOutText(root) }
      report.put("running", type.getMethod("isRunning").invoke(application))
      report.put("windowShown", shown)
    } else {
      // Activity initializers have not run, and the bundle opens storage.
      StorageModule.initialize(context)
      val start = type.getMethod("start", Context::class.java, String::class.java)
      val before = SystemClock.elapsedRealtimeNanos()
      start.invoke(application, context, "main.js")
      val elapsed = SystemClock.elapsedRealtimeNanos() - before
      report.put("startMs", elapsed / 1e6)
      report.put("running", type.getMethod("isRunning").invoke(application))
    }
    resultData = report.toString()
  }

  /** Whether the fixture's first screen reached this window: a label below it has a size. */
  private fun hasLaidOutText(view: View): Boolean {
    if (!view.isShown) return false
    if (view is TextView) return view.width > 0 && view.height > 0
    if (view !is ViewGroup) return false
    for (index in 0 until view.childCount) {
      val child = view.getChildAt(index)
      if (hasLaidOutText(child)) return true
    }
    return false
  }
}
