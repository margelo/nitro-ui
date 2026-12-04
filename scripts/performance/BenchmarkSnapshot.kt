package com.margelo.nitroui.example

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Base64
import com.callstack.performanceanalytics.CallstackPerformanceAnalytics

class BenchmarkSnapshot : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    // Avoid serializing the session on the UI thread during a measured draw.
    val paintCount = intent.getIntExtra("paint-count", 0)
    if (BenchmarkPaintActivity.completedPaintActivities < paintCount) return
    val files = CallstackPerformanceAnalytics.readStoredPayloadFilesForDebug(context)
    val session = files.current.singleOrNull() ?: return
    val bytes = session.content.toByteArray(Charsets.UTF_8)
    resultData = Base64.encodeToString(bytes, Base64.NO_WRAP)
  }
}
