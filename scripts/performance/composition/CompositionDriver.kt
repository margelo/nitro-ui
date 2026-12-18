package com.margelo.nitroui.example

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Debug
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.view.Choreographer
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputConnection
import android.view.inspector.WindowInspector
import android.widget.EditText
import android.widget.TextView
import org.json.JSONObject

private const val CYCLES = 64
private const val TEXT = "HANNO"

/** Installed only by the composition benchmark staging script. */
class CompositionDriver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val pending = goAsync()
    fun finish(report: JSONObject) {
      pending.resultData = Base64.encodeToString(report.toString().toByteArray(Charsets.UTF_8), Base64.NO_WRAP)
      pending.finish()
    }
    try {
      drive(::finish)
    } catch (error: Throwable) {
      finish(JSONObject().put("error", error.toString()))
    }
  }

  private fun drive(finish: (JSONObject) -> Unit) {
    val root = WindowInspector.getGlobalWindowViews().single { it.hasWindowFocus() }
    val editor = root.descendants().filterIsInstance<EditText>().single()
    check(editor.requestFocus()) { "Could not focus the TextInput" }
    editor.setSelection(editor.length())
    // The renderer's own InputConnection, which an IME would use.
    val connection: InputConnection = editor.onCreateInputConnection(EditorInfo()) ?: error("Missing input connection")
    val handler = Handler(Looper.getMainLooper())
    handler.postDelayed({
      val start = counts(root)
      val startCpuNs = Debug.threadCpuTimeNanos()
      var step = 0
      // One composition change per frame: mark the whole unchanged text, then unmark it.
      val frame = object : Choreographer.FrameCallback {
        override fun doFrame(frameTimeNanos: Long) {
          if (step < CYCLES * 2) {
            if (step % 2 == 0) connection.setComposingRegion(0, TEXT.length) else connection.finishComposingText()
            step++
            Choreographer.getInstance().postFrameCallback(this)
            return
          }
          // The last React commit belongs in the window.
          handler.postDelayed({
            val cpuNs = Debug.threadCpuTimeNanos() - startCpuNs
            val end = counts(root)
            connection.closeConnection()
            finish(
              JSONObject()
                .put("cycles", CYCLES)
                .put("text", editor.text.toString())
                .put("textNotifications", end.first - start.first)
                .put("selectionNotifications", end.second - start.second)
                .put("mainThreadCpuMs", cpuNs / 1_000_000.0)
            )
          }, 250)
        }
      }
      Choreographer.getInstance().postFrameCallback(frame)
    }, 1000)
  }

  private fun counts(root: View): Pair<Int, Int> {
    val pattern = Regex("text:(\\d+) selection:(\\d+)")
    val match = root.descendants().filterIsInstance<TextView>()
      .firstNotNullOf { pattern.matchEntire(it.text.toString()) }
    return match.groupValues[1].toInt() to match.groupValues[2].toInt()
  }

  private fun View.descendants(): Sequence<View> = sequence {
    yield(this@descendants)
    if (this@descendants is ViewGroup) {
      for (index in 0 until childCount) yieldAll(getChildAt(index).descendants())
    }
  }
}
