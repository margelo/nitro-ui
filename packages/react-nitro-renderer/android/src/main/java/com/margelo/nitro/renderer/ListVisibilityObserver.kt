package com.margelo.nitro.renderer

import android.graphics.Rect
import android.os.SystemClock
import android.view.View
import androidx.recyclerview.widget.RecyclerView
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.callSync
import kotlin.math.ceil
import kotlin.math.max
import kotlin.math.min

internal class ListVisibilityObserver(
  private val list: RecyclerView,
  private val horizontal: Boolean,
  val percent: Double,
  val milliseconds: Double,
  var callback: Callback<(DoubleArray) -> Unit>,
  private val cellId: (RecyclerView.ViewHolder) -> Int,
) : RecyclerView.OnScrollListener(), View.OnAttachStateChangeListener {
  private class Visit(val start: Long, var revision: Long, var reported: Boolean = false)

  private val visits = mutableMapOf<Long, Visit>()
  private val viewport = Rect()
  private var revision = 0L
  private var scheduled: Long? = null
  private val deliver = Runnable {
    scheduled = null
    scan(true)
  }

  init {
    list.addOnScrollListener(this)
    list.addOnAttachStateChangeListener(this)
  }

  override fun onScrolled(recyclerView: RecyclerView, dx: Int, dy: Int) = layoutChanged()
  override fun onViewAttachedToWindow(view: View) = layoutChanged()
  override fun onViewDetachedFromWindow(view: View) = reset()

  fun layoutChanged() = scan(false)

  private fun scan(delivery: Boolean) {
    if (!list.isShown || list.windowVisibility != View.VISIBLE || !list.getLocalVisibleRect(viewport)) {
      reset()
      return
    }
    val start = if (horizontal) viewport.left else viewport.top
    val end = if (horizontal) viewport.right else viewport.bottom
    val now = SystemClock.uptimeMillis()
    var next: Long? = null
    var ready: MutableList<Double>? = null
    revision += 1
    for (index in 0 until list.childCount) {
      val child = list.getChildAt(index)
      val holder = list.getChildViewHolder(child)
      if (holder.bindingAdapterPosition == RecyclerView.NO_POSITION) continue
      val length = if (horizontal) child.width else child.height
      val leading = if (horizontal) child.x.toDouble() else child.y.toDouble()
      val trailing = min(end.toDouble(), leading + length)
      val visible = trailing - max(start.toDouble(), leading)
      if (visible <= 0 || visible * 100 < length * percent) continue
      val visit = visits.getOrPut(holder.itemId) { Visit(now, revision) }
      visit.revision = revision
      if (visit.reported) continue
      val due = ceil(visit.start + milliseconds).toLong()
      if (delivery && due <= now) {
        visit.reported = true
        if (ready == null) ready = mutableListOf()
        val binding = cellId(holder)
        ready.add(binding.toDouble())
      } else if (next == null || due < next) {
        next = due
      }
    }
    visits.values.removeAll { it.revision != revision }
    schedule(next, now)
    if (ready != null) {
      val ids = ready.toDoubleArray()
      callback.callSync(ids)
    }
  }

  private fun schedule(next: Long?, now: Long) {
    if (next == scheduled) return
    list.removeCallbacks(deliver)
    scheduled = next
    if (next != null) {
      val delay = (next - now).coerceAtLeast(0)
      list.postDelayed(deliver, delay)
    }
  }

  private fun reset() {
    list.removeCallbacks(deliver)
    scheduled = null
    visits.clear()
  }

  fun disconnect() {
    list.removeOnScrollListener(this)
    list.removeOnAttachStateChangeListener(this)
    reset()
  }
}
