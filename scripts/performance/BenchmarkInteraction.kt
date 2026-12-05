package com.margelo.nitroui.example

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.SystemClock
import android.util.Base64
import android.view.Choreographer
import android.view.InputDevice
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.view.inspector.WindowInspector
import android.widget.EditText
import android.widget.ScrollView
import android.widget.TextView
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import com.callstack.performanceanalytics.CallstackPerformanceAnalytics
import com.callstack.performanceanalytics.ThreadBenchmark
import java.util.UUID
import kotlin.coroutines.Continuation
import kotlin.coroutines.EmptyCoroutineContext
import kotlin.coroutines.resume
import kotlin.coroutines.startCoroutine
import kotlin.coroutines.suspendCoroutine
import org.json.JSONObject

/** Drives a mounted Nitro view on the Android main looper, one native edit or move per vsync. */
class BenchmarkInteraction : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val pending = goAsync()
    val work = suspend {
      val action = intent.getStringExtra("scenario") ?: error("Missing interaction name")
      measure(context, action)
    }
    work.startCoroutine(object : Continuation<JSONObject> {
      override val context = EmptyCoroutineContext
      override fun resumeWith(result: Result<JSONObject>) {
        try {
          val error = result.exceptionOrNull()
          val message = if (error == null) result.getOrThrow().toString() else error.toString()
          pending.resultCode = if (error == null) 0 else 1
          pending.resultData = Base64.encodeToString(message.toByteArray(Charsets.UTF_8), Base64.NO_WRAP)
        } finally {
          pending.finish()
        }
      }
    })
  }
}

private suspend fun measure(context: Context, action: String): JSONObject {
  check(Build.VERSION.SDK_INT >= 31) { "Frame deadline benchmarks require Android 12 or newer" }
  val root = WindowInspector.getGlobalWindowViews().single { it.hasWindowFocus() }
  val deadline = SystemClock.uptimeMillis() + 8_000
  nextFrame(deadline)
  val scope = UUID.randomUUID().toString()
  val gesture = when (action) {
    "text-input" -> textEdits(root)
    "scroll" -> scrollDrag(root)
    "list-rebind" -> listRebind(root)
    else -> error("Unknown interaction")
  }
  val window: ThreadBenchmark.Result
  CallstackPerformanceAnalytics.markFrameScope(action, "active", "", scope)
  try {
    nextFrame(deadline)
    window = ThreadBenchmark(action).use { benchmark ->
      for (frame in 0 until gesture.steps) {
        gesture.step(frame)
        nextFrame(deadline)
      }
      benchmark.end()
    }
  } finally {
    CallstackPerformanceAnalytics.markFrameScope(action, "finished", "", scope)
  }
  gesture.verify()
  // A later frame on this same window is a delivery barrier for the SDK's asynchronous listener.
  root.postInvalidateOnAnimation()
  var frames = scopedFrames(context, scope)
  while (frames == null) {
    nextFrame(deadline)
    frames = scopedFrames(context, scope)
  }
  return JSONObject().apply {
    put("window", window.toJson())
    put("frames", frames)
  }
}

private suspend fun nextFrame(deadline: Long) {
  check(SystemClock.uptimeMillis() < deadline) { "Timed out waiting for the interaction or SDK frame delivery" }
  suspendCoroutine<Unit> { continuation ->
    Choreographer.getInstance().postFrameCallback { continuation.resume(Unit) }
  }
}

private class Gesture(val steps: Int, val step: (Int) -> Unit, val verify: () -> Unit)

private fun textEdits(root: View): Gesture {
  val editor = root.descendants().filterIsInstance<EditText>().single()
  check(editor.requestFocus()) { "The mounted TextInput could not take focus" }
  val connection = editor.onCreateInputConnection(EditorInfo()) ?: error("Missing TextInput input connection")
  val input = "sphinxofblackquartzjudgemyvow"
  return Gesture(input.length, { index ->
    check(connection.commitText(input[index].toString(), 1)) { "Native IME edit failed" }
  }, {
    connection.closeConnection()
    check(editor.text.toString() == input.uppercase(java.util.Locale.ROOT)) { "The native editor did not apply every transformed edit" }
  })
}

private fun scrollDrag(root: View): Gesture {
  val scroll = root.descendants().filterIsInstance<ScrollView>().single()
  val initialY = scroll.scrollY
  return drag(root, scroll, moves = 48, repeats = 1, finalAction = MotionEvent.ACTION_UP) {
    check(scroll.scrollY - initialY > scroll.height / 4) { "The scroll gesture did not move the native viewport" }
  }
}

private fun listRebind(root: View): Gesture {
  val list = root.descendants().filterIsInstance<RecyclerView>().single()
  val manager = list.layoutManager as? LinearLayoutManager ?: error("Missing native List layout manager")
  val initialIndex = manager.findFirstVisibleItemPosition()
  check(initialIndex == 0) { "List rebind must start at the first row" }
  var recycled = 0
  val listener = RecyclerView.RecyclerListener { recycled++ }
  list.addRecyclerListener(listener)
  return drag(root, list, moves = 24, repeats = 2, finalAction = MotionEvent.ACTION_CANCEL) {
    list.removeRecyclerListener(listener)
    val index = manager.findFirstVisibleItemPosition()
    check(index > initialIndex && recycled > 0) { "The List did not scroll through and recycle native cells" }
    val row = manager.findViewByPosition(index) ?: error("Missing the newly visible List row")
    val title = row.descendants().filterIsInstance<TextView>().first()
    check(title.text.toString() == "List row $index") { "The recycled row did not display its bound item" }
  }
}

private fun drag(
  root: View,
  scroll: View,
  moves: Int,
  repeats: Int,
  finalAction: Int,
  verify: () -> Unit,
): Gesture {
  val viewport = scroll.height
  check(viewport > 0 && scroll.canScrollVertically(1)) { "The mounted view has no scrollable content" }
  val location = IntArray(2)
  scroll.getLocationInWindow(location)
  val x = location[0] + scroll.width * 0.5f
  var downAt = 0L
  val steps = moves + 2
  return Gesture(repeats * steps, { step ->
    val frame = step % steps
    val action = when (frame) {
      0 -> MotionEvent.ACTION_DOWN
      moves + 1 -> finalAction
      else -> MotionEvent.ACTION_MOVE
    }
    val now = SystemClock.uptimeMillis()
    if (frame == 0) downAt = now
    val fraction = minOf(frame, moves).toFloat() / moves
    val y = location[1] + viewport * (0.8f - 0.6f * fraction)
    val event = MotionEvent.obtain(downAt, now, action, x, y, 0)
    try {
      event.source = InputDevice.SOURCE_TOUCHSCREEN
      check(root.dispatchTouchEvent(event)) { "The app did not handle the scroll gesture" }
    } finally {
      event.recycle()
    }
  }, verify)
}

private fun View.descendants(): Sequence<View> = sequence {
  yield(this@descendants)
  if (this@descendants is ViewGroup) {
    for (index in 0 until childCount) yieldAll(getChildAt(index).descendants())
  }
}

private fun ThreadBenchmark.Result.toJson() = JSONObject().apply {
  put("name", name)
  put("threadId", threadId)
  put("elapsedMs", elapsedMs)
  put("threadCpuMs", threadCpuMs)
  put("countersAvailable", countersAvailable)
  put("instructions", instructions)
  put("cycles", cycles)
  put("timeEnabledNs", timeEnabledNs)
  put("timeRunningNs", timeRunningNs)
  put("counterErrno", counterErrno)
}

private fun scopedFrames(context: Context, scope: String): JSONObject? {
  val files = CallstackPerformanceAnalytics.readStoredPayloadFilesForDebug(context)
  val session = files.current.singleOrNull() ?: return null
  val samples = JSONObject(session.content).getJSONArray("samples")
  var ended = false
  var total = 0L
  var janky = 0L
  var dropped = 0L
  var time = 0.0
  var overrun = 0.0
  for (index in 0 until samples.length()) {
    val sample = samples.getJSONObject(index)
    if (sample.getString("type") != "frames") continue
    val dimensions = sample.getJSONObject("dimensions")
    if (dimensions.optString("transitionId") != scope) continue
    val metrics = sample.getJSONObject("metrics")
    if (dimensions.getString("phase") == "finished") {
      if (metrics.getLong("totalFrameCount") > 0) ended = true
      continue
    }
    check(dimensions.getString("frameTimingSource") == "androidDeadline")
    total += metrics.getLong("totalFrameCount")
    janky += metrics.getLong("jankFrameCount")
    dropped += metrics.getLong("droppedFrameReportCount")
    time += metrics.getDouble("totalFrameTimeMs")
    overrun += metrics.getDouble("frameDeadlineOverrunMs")
  }
  if (!ended) return null
  check(total > 0) { "The SDK reported no frames within the interaction" }
  return JSONObject().apply {
    put("totalFrames", total)
    put("jankyFrames", janky)
    put("droppedReports", dropped)
    put("totalFrameTimeMs", time)
    put("deadlineOverrunMs", overrun)
  }
}
