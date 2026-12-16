package com.margelo.nitro.renderer

import android.view.View
import android.widget.TextView

// Mirrors TextView.onMeasure for wrap_content: AT_MOST -> min(desired, size), so wrapping text takes the full spec size.
class FakeText(private val desiredPx: Int, density: Float) : TextView() {
  init {
    resources.displayMetrics.density = density
    setPadding(36, 24, 36, 24)
  }

  override fun onMeasure(w: Int, h: Int) {
    val size = View.MeasureSpec.getSize(w)
    val width = when (View.MeasureSpec.getMode(w)) {
      View.MeasureSpec.EXACTLY -> size
      View.MeasureSpec.AT_MOST -> minOf(desiredPx, size)
      else -> desiredPx
    }
    setMeasuredDimension(width, if (desiredPx > width) 98 else 49)
  }
}

private var failures = 0

private fun case(name: String, density: Float, desiredPx: Int, limitPx: Float, mode: Int, minimum: (Int) -> Float) {
  val label = FakeText(desiredPx, density)
  val packed = textMeasure(label).measure(limitPx / density, mode, 0f, LayoutNode.MEASURE_UNDEFINED)
  val reported = Float.fromBits((packed ushr 32).toInt()) * density
  val need = minimum(label.measuredWidth)
  val paddingOk = label.paddingLeft == 36 && label.paddingTop == 24
  val ok = reported >= need - 0.01f && paddingOk
  if (!ok) failures++
  println("${if (ok) "PASS" else "FAIL"} $name: density=$density limit=${limitPx}px textView.measuredWidth=${label.measuredWidth}px reported=${"%.3f".format(reported)}px need>=${"%.3f".format(need)}px paddingRestored=$paddingOk")
}

fun main() {
  case("unbounded single line keeps a spare pixel (#945)", 2.625f, 59, 0f, LayoutNode.MEASURE_UNDEFINED) { it + 1f }
  case("at-most with room keeps a spare pixel", 2.625f, 59, 200f, LayoutNode.MEASURE_AT_MOST) { it + 1f }
  case("at-most fractional limit, wrapping text not below TextView width", 2.625f, 400, 58.5f, LayoutNode.MEASURE_AT_MOST) { it.toFloat() }
  case("at-most fractional limit, wrapping text not below TextView width", 2.75f, 900, 300.3f, LayoutNode.MEASURE_AT_MOST) { it.toFloat() }
  case("at-most integer limit, wrapping text not below TextView width", 2.625f, 400, 59f, LayoutNode.MEASURE_AT_MOST) { it.toFloat() }
  case("exactly is unchanged", 2.625f, 59, 63f, LayoutNode.MEASURE_EXACTLY) { it.toFloat() - 1f }
  println("failures=$failures")
  if (failures > 0) kotlin.system.exitProcess(1)
}
