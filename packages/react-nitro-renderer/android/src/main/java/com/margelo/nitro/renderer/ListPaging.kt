package com.margelo.nitro.renderer

import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.PagerSnapHelper
import androidx.recyclerview.widget.RecyclerView
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.callSync
import kotlin.math.abs

internal class ListPaging(
  private val list: RecyclerView,
  private val layout: LinearLayoutManager,
) : RecyclerView.OnScrollListener() {
  private val snap = PagerSnapHelper()
  private var callback: Callback<(Double) -> Unit>? = null
  private var requestedIndex = 0
  private var lastSelection = RecyclerView.NO_POSITION
  private var destination: Int? = null
  private var viewport = 0
  private val afterLayout = Runnable { reportSettledPage() }

  init {
    list.clipToPadding = true
    snap.attachToRecyclerView(list)
    list.addOnScrollListener(this)
  }

  fun update(index: Int, onSelected: Callback<(Double) -> Unit>) {
    if (callback == null || requestedIndex != index) destination = index
    requestedIndex = index
    callback = onSelected
  }

  fun applyLayout(width: Int, count: Int) {
    if (count == 0 || width <= 0) return
    val resized = width != viewport
    viewport = width
    var next = destination
    if (next == null && (resized || lastSelection >= count)) next = lastSelection.coerceAtLeast(0)
    if (next == null) return
    destination = null
    val index = next.coerceIn(0, count - 1)
    if (resized || lastSelection == RecyclerView.NO_POSITION) {
      layout.scrollToPositionWithOffset(index, 0)
    } else if (index != currentIndex()) {
      list.smoothScrollToPosition(index)
    }
    list.removeCallbacks(afterLayout)
    list.post(afterLayout)
  }

  private fun currentIndex(): Int {
    val view = snap.findSnapView(layout) ?: return RecyclerView.NO_POSITION
    val distance = snap.calculateDistanceToFinalSnap(layout, view) ?: return RecyclerView.NO_POSITION
    if (abs(distance[0]) > 1) return RecyclerView.NO_POSITION
    return layout.getPosition(view)
  }

  override fun onScrollStateChanged(recyclerView: RecyclerView, newState: Int) {
    if (newState == RecyclerView.SCROLL_STATE_IDLE) reportSettledPage()
  }

  private fun reportSettledPage() {
    if (list.scrollState != RecyclerView.SCROLL_STATE_IDLE) return
    val index = currentIndex()
    if (index == RecyclerView.NO_POSITION || index == lastSelection) return
    lastSelection = index
    callback?.callSync(index.toDouble())
  }

  fun close() {
    callback = null
    list.removeCallbacks(afterLayout)
    list.removeOnScrollListener(this)
    snap.attachToRecyclerView(null)
    list.clipToPadding = false
  }
}
