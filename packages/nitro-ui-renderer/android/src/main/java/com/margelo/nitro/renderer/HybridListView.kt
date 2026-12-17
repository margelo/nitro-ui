package com.margelo.nitro.renderer

import android.content.Context
import android.view.View
import android.view.ViewGroup
import androidx.recyclerview.widget.DefaultItemAnimator
import androidx.recyclerview.widget.DiffUtil
import androidx.recyclerview.widget.LinearLayoutManager
import android.graphics.Color
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import androidx.recyclerview.widget.RecyclerView
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.core.callOnUI
import com.margelo.nitro.core.callSync
import com.margelo.nitro.core.createMainHandler
import kotlin.math.roundToInt

class HybridListView private constructor(
  private val shell: ListViewShell,
  override val nativeState: ViewState,
) : HybridListViewSpec(), NativeView, ViewOperations by nativeState, AutoCloseable {
  private val recyclerView = RecyclerView(shell.context)
  private val layoutManager = LinearLayoutManager(shell.context)
  private val horizontal: Boolean get() = layoutManager.orientation == RecyclerView.HORIZONTAL
  private var onScroll: Callback<(ScrollEvent) -> Unit>? = null
  private var offsetX = 0L
  private var offsetY = 0L
  // The first and last laid out rows at the last offset update, and where they were then.
  private val trackedFirst = TrackedRow()
  private val trackedLast = TrackedRow()
  private var refreshLayout: SwipeRefreshLayout? = null
  private var refreshOffset: Int? = null
  private val adapter = CellAdapter()
  private val itemAnimator = DefaultItemAnimator()
  private val handler = createMainHandler()
  private var cellRenderer: Callback<(Double, HybridViewSpec, String, Double) -> Unit>? = null
  private var items = emptyList<CellItem>()
  private var anchorId: String? = null
  private var anchorAlignment = 0.0
  private var anchorPosition = RecyclerView.NO_POSITION
  private var pendingSnapshot: PendingSnapshot? = null
  private var snapshotCompletion: Callback<() -> Unit>? = null
  private var snapshotGeneration = 0L
  private var appliedFrame: Frame? = null
  private var contentPadding: EdgeInsets? = null
  private var appliedPaddingDensity: Double? = null
  private var appliedCrossAxisSize = 0.0
  private var isApplyScheduled = false
  private var isApplying = false
  private var needsClearDataSource = false
  private var isClosed = false
  private var nextCellId = 0
  private var nextItemId = 0L
  private val viewTypes = mutableMapOf<String, Int>()
  private val applyUpdate = Runnable { applyPendingUpdates() }
  private var startObserver: EdgeObserver? = null
  private var endObserver: EdgeObserver? = null
  private var isEdgeCheckScheduled = false
  private val edgeCheck = Runnable {
    isEdgeCheckScheduled = false
    checkEdges()
  }

  init {
    nativeState.bind(this)
    RuntimeResources.register(this)
    recyclerView.layoutManager = layoutManager
    recyclerView.addOnScrollListener(object : RecyclerView.OnScrollListener() {
      override fun onScrollStateChanged(recyclerView: RecyclerView, newState: Int) {
        if (newState == RecyclerView.SCROLL_STATE_IDLE) return
        anchorId = null
        anchorPosition = RecyclerView.NO_POSITION
      }

      override fun onScrolled(view: RecyclerView, dx: Int, dy: Int) {
        updateScrollOffset(dx, dy)
        scheduleEdgeCheck()
      }
    })
    recyclerView.clipToPadding = false
    recyclerView.isVerticalScrollBarEnabled = true
    recyclerView.isHorizontalScrollBarEnabled = true
    itemAnimator.supportsChangeAnimations = false
    recyclerView.itemAnimator = null
    adapter.setHasStableIds(true)
    recyclerView.adapter = adapter
    shell.addView(recyclerView)
    shell.onLayoutRequested = {
      if (isApplying == false) scheduleApply()
    }
  }

  override var showsVerticalScrollIndicator: Boolean
    get() = recyclerView.isVerticalScrollBarEnabled
    set(value) { recyclerView.isVerticalScrollBarEnabled = value }

  override var showsHorizontalScrollIndicator: Boolean
    get() = recyclerView.isHorizontalScrollBarEnabled
    set(value) { recyclerView.isHorizontalScrollBarEnabled = value }

  override fun setOnScroll(callback: Callback<(ScrollEvent) -> Unit>?) {
    onScroll = callback
  }

  /** How far the row's leading edge sits before the padded leading edge of the viewport, in pixels. */
  private fun startDistance(cell: View): Long {
    if (horizontal == false) return recyclerView.paddingTop.toLong() - cell.top
    if (recyclerView.layoutDirection == View.LAYOUT_DIRECTION_RTL) {
      return recyclerView.width.toLong() - recyclerView.paddingRight - cell.right
    }
    return recyclerView.paddingLeft.toLong() - cell.left
  }

  private fun track(row: TrackedRow, cell: View) {
    val holder = recyclerView.getChildViewHolder(cell)
    row.holder = holder
    row.itemId = holder.itemId
    row.start = startDistance(cell)
  }

  /** How far the row moved since the last update, or null if it is no longer laid out. */
  private fun movement(row: TrackedRow): Long? {
    val holder = row.holder ?: return null
    if (holder.itemView.parent !== recyclerView) return null
    if (holder.itemId != row.itemId) return null
    if (holder.bindingAdapterPosition == RecyclerView.NO_POSITION) return null
    return startDistance(holder.itemView) - row.start
  }

  /** The length of the rows before `first`, if they are as long as the laid out rows are on average. */
  private fun estimatedLead(first: View, last: View, position: Int): Long {
    val span = if (horizontal) {
      maxOf(first.right, last.right) - minOf(first.left, last.left)
    } else {
      last.bottom - first.top
    }
    return position.toLong() * span / layoutManager.childCount
  }

  private fun updateScrollOffset(dx: Int, dy: Int) {
    // RecyclerView does not know how far its content has scrolled. Item zero gives the exact
    // distance whenever it is laid out. Past it, keep the consumed pixels, even while
    // unsubscribed. Layout can also move the rows without a scroll, for example to fill a gap
    // at the end, so follow a row that stayed laid out. A jump to rows that were not laid out,
    // such as a far anchor, leaves nothing to follow. Estimate the distance from the laid out
    // rows' average size then, as RecyclerView's scrollbar metrics do.
    val first = layoutManager.getChildAt(0)
    val last = layoutManager.getChildAt(layoutManager.childCount - 1)
    var offset = 0L
    if (first == null || last == null) {
      trackedFirst.holder = null
      trackedLast.holder = null
    } else {
      val start = startDistance(first)
      val position = layoutManager.getPosition(first)
      val previous = if (horizontal) offsetX else offsetY
      val delta = if (horizontal) dx else dy
      val moved = movement(trackedFirst) ?: movement(trackedLast)
      val tracked = if (moved != null) previous + moved else if (delta != 0) previous + delta else null
      val reversed = horizontal && recyclerView.layoutDirection == View.LAYOUT_DIRECTION_RTL
      val direction = if (reversed) -1L else 1L
      offset = when {
        position == 0 -> start
        // The rows before `first` lie between it and the start, so a tracked distance short
        // of `start` has drifted, for example after an earlier estimate.
        tracked == null || (tracked - start) * direction < 0 -> {
          start + direction * estimatedLead(first, last, position)
        }
        else -> tracked
      }
      track(trackedFirst, first)
      track(trackedLast, last)
    }
    val x = if (horizontal) offset else 0L
    val y = if (horizontal) 0L else offset
    if (x == offsetX && y == offsetY) return
    offsetX = x
    offsetY = y
    onScroll?.reportScroll(x, y, nativeState.density)
  }

  override fun setOnStartReached(threshold: Double, callback: Callback<(Double) -> Unit>?) {
    require(threshold.isFinite() && threshold >= 0) { "List onStartReachedThreshold must be finite and non-negative." }
    startObserver = callback?.let { EdgeObserver(threshold, it, startObserver) }
    scheduleEdgeCheck()
  }

  override fun setOnEndReached(threshold: Double, callback: Callback<(Double) -> Unit>?) {
    require(threshold.isFinite() && threshold >= 0) { "List onEndReachedThreshold must be finite and non-negative." }
    endObserver = callback?.let { EdgeObserver(threshold, it, endObserver) }
    scheduleEdgeCheck()
  }

  // Scrolling, layout and snapshots all move the edges, so one posted check covers a turn's changes.
  private fun scheduleEdgeCheck() {
    if (startObserver == null && endObserver == null) return
    if (isEdgeCheckScheduled) return
    isEdgeCheckScheduled = true
    handler.post(edgeCheck)
  }

  private fun checkEdges() {
    // An applying snapshot reports its own row count once it has finished.
    if (isClosed || cellRenderer == null || pendingSnapshot != null || snapshotCompletion != null) return
    val count = items.size
    val first = layoutManager.getChildAt(0)
    val last = layoutManager.getChildAt(layoutManager.childCount - 1)
    if (count == 0 || first == null || last == null) {
      startObserver?.reset()
      endObserver?.reset()
      return
    }
    val viewport = if (horizontal) recyclerView.width else recyclerView.height
    if (viewport <= 0) return
    val reversed = horizontal && recyclerView.layoutDirection == View.LAYOUT_DIRECTION_RTL
    val direction = if (reversed) -1L else 1L
    // Rows that are not laid out are taken to be as long as the laid out rows are on average.
    val firstPosition = layoutManager.getPosition(first)
    val lastPosition = layoutManager.getPosition(last)
    val before = estimatedLead(first, last, firstPosition)
    val after = estimatedLead(first, last, count - 1 - lastPosition)
    val start = (startDistance(first) * direction + before).coerceAtLeast(0L)
    val end = (endDistance(last) + after).coerceAtLeast(0L)
    val density = nativeState.density.toDouble()
    startObserver?.report(start / density, viewport / density, count)
    endObserver?.report(end / density, viewport / density, count)
  }

  /** How far the row's trailing edge sits past the padded trailing edge of the viewport, in pixels. */
  private fun endDistance(cell: View): Long {
    if (horizontal == false) return cell.bottom.toLong() - recyclerView.height + recyclerView.paddingBottom
    if (recyclerView.layoutDirection == View.LAYOUT_DIRECTION_RTL) {
      return recyclerView.paddingLeft.toLong() - cell.left
    }
    return cell.right.toLong() - recyclerView.width + recyclerView.paddingRight
  }

  override fun setHorizontal(horizontal: Boolean) {
    val orientation = if (horizontal) RecyclerView.HORIZONTAL else RecyclerView.VERTICAL
    layoutManager.orientation = orientation
  }

  override fun setRefreshControl(onRefresh: Callback<() -> Unit>, refreshing: Boolean, offset: Double, tint: Double?) {
    if (horizontal) return
    require(offset.isFinite()) { "List refresh indicator offset must be finite." }
    val control = refreshLayout ?: attachRefreshLayout()
    control.setOnRefreshListener { onRefresh.callSync() }
    val density = nativeState.density
    val top = (offset * density).roundToInt()
    if (refreshOffset != top) {
      val diameter = control.progressCircleDiameter
      val target = (64 * density).roundToInt()
      control.setProgressViewOffset(false, top - diameter, top + target - diameter)
      refreshOffset = top
    }
    val indicatorColor = tint?.let(ViewState::colorToArgb) ?: Color.BLACK
    control.setColorSchemeColors(indicatorColor)
    if (control.isRefreshing != refreshing) control.isRefreshing = refreshing
  }

  private fun attachRefreshLayout(): SwipeRefreshLayout {
    val control = SwipeRefreshLayout(shell.context)
    shell.removeView(recyclerView)
    control.addView(recyclerView)
    shell.addView(control)
    refreshLayout = control
    scheduleApply()
    return control
  }

  override fun clearRefreshControl() {
    val control = refreshLayout ?: return
    control.setOnRefreshListener(null)
    control.isRefreshing = false
    control.removeView(recyclerView)
    shell.removeView(control)
    shell.addView(recyclerView)
    refreshLayout = null
    refreshOffset = null
    scheduleApply()
  }

  override fun setEstimatedItemSize(size: Double?) = Unit

  override fun setAnchorItemId(id: String?, alignment: Double?) {
    anchorAlignment = alignment ?: 0.0
    anchorId = id
    updateAnchorPosition()
    scheduleApply()
  }

  private fun updateAnchorPosition() {
    val id = anchorId
    anchorPosition = if (id == null) RecyclerView.NO_POSITION else items.indexOfFirst { it.descriptor.id == id }
  }

  private fun positionMeasuredAnchor() {
    if (anchorPosition == RecyclerView.NO_POSITION) return
    val cell = layoutManager.findViewByPosition(anchorPosition) ?: return
    if (horizontal) {
      val viewport = recyclerView.width - recyclerView.paddingLeft - recyclerView.paddingRight
      val width = layoutManager.getDecoratedMeasuredWidth(cell)
      val offset = ((viewport - width) * anchorAlignment).roundToInt()
      val distance = if (recyclerView.layoutDirection == View.LAYOUT_DIRECTION_RTL) {
        layoutManager.getDecoratedRight(cell) - recyclerView.width + recyclerView.paddingRight + offset
      } else {
        layoutManager.getDecoratedLeft(cell) - recyclerView.paddingLeft - offset
      }
      if (distance != 0) recyclerView.scrollBy(distance, 0)
    } else {
      val viewport = recyclerView.height - recyclerView.paddingTop - recyclerView.paddingBottom
      val height = layoutManager.getDecoratedMeasuredHeight(cell)
      val offset = ((viewport - height) * anchorAlignment).roundToInt()
      val distance = layoutManager.getDecoratedTop(cell) - recyclerView.paddingTop - offset
      if (distance != 0) recyclerView.scrollBy(0, distance)
    }
  }

  override fun setContentPadding(padding: EdgeInsets) {
    val validTop = padding.top.isFinite() && padding.top >= 0
    val validRight = padding.right.isFinite() && padding.right >= 0
    val validBottom = padding.bottom.isFinite() && padding.bottom >= 0
    val validLeft = padding.left.isFinite() && padding.left >= 0
    require(validTop && validRight && validBottom && validLeft) {
      "List contentPadding edges must be finite and non-negative."
    }
    contentPadding = padding
    appliedPaddingDensity = null
    scheduleApply()
  }

  override fun applySnapshot(
    items: Array<ListItemDescriptor>,
    animated: Boolean,
    renderer: Callback<(Double, HybridViewSpec, String, Double) -> Unit>,
    onApplied: Callback<() -> Unit>,
  ) {
    check(pendingSnapshot == null && snapshotCompletion == null) {
      "List snapshots must be applied serially."
    }
    pendingSnapshot = PendingSnapshot(items, animated, renderer, onApplied)
    scheduleApply()
  }

  override fun clearDataSource() {
    snapshotGeneration += 1
    pendingSnapshot = null
    snapshotCompletion = null
    cellRenderer = null
    startObserver?.reset()
    endObserver?.reset()
    handler.removeCallbacks(edgeCheck)
    isEdgeCheckScheduled = false
    anchorId = null
    anchorPosition = RecyclerView.NO_POSITION
    needsClearDataSource = true
    scheduleApply()
  }

  override fun getFrame(): Frame = nativeState.layoutFrame

  override fun setFrame(frame: Frame) {
    if (nativeState.layoutFrame == frame) return
    nativeState.layoutFrame = frame
    scheduleApply()
  }

  private fun scheduleApply() {
    if (isApplyScheduled) return
    isApplyScheduled = true
    shell.hasPendingLayout = true
    handler.post(applyUpdate)
  }

  private fun applyPendingUpdates() {
    isApplyScheduled = false
    isApplying = true
    try {
      if (needsClearDataSource) clearNativeDataSource()
      if (isClosed) return
      val frame = nativeState.layoutFrame
      if (appliedFrame != frame) {
        appliedFrame = frame
        nativeState.setFrame(frame)
      }
      val density = nativeState.density.toDouble()
      val padding = contentPadding
      if (padding != null && appliedPaddingDensity != density) {
        appliedPaddingDensity = density
        val left = (padding.left * density).roundToInt()
        val top = (padding.top * density).roundToInt()
        val right = (padding.right * density).roundToInt()
        val bottom = (padding.bottom * density).roundToInt()
        recyclerView.setPadding(left, top, right, bottom)
      }
      val width = shell.width
      val height = shell.height
      val crossAxisPixels = if (horizontal) {
        height.toDouble() - recyclerView.paddingTop - recyclerView.paddingBottom
      } else {
        width.toDouble() - recyclerView.paddingLeft - recyclerView.paddingRight
      }
      val crossAxisSize = crossAxisPixels.coerceAtLeast(0.0) / density
      val crossAxisChanged = appliedCrossAxisSize != crossAxisSize
      appliedCrossAxisSize = crossAxisSize
      val snapshot = pendingSnapshot
      pendingSnapshot = null
      if (snapshot != null) applySnapshotUpdate(snapshot)
      val generation = snapshotGeneration
      if (crossAxisChanged) adapter.notifyItemRangeChanged(0, items.size)
      val hasAnchor = width > 0 && height > 0 && anchorPosition != RecyclerView.NO_POSITION
      // An offscreen self-sizing cell must be attached before its alignment is known.
      if (hasAnchor && layoutManager.findViewByPosition(anchorPosition) == null) {
        layoutManager.scrollToPositionWithOffset(anchorPosition, 0)
      }
      val widthSpec = View.MeasureSpec.makeMeasureSpec(width, View.MeasureSpec.EXACTLY)
      val heightSpec = View.MeasureSpec.makeMeasureSpec(height, View.MeasureSpec.EXACTLY)
      val content = refreshLayout ?: recyclerView
      content.measure(widthSpec, heightSpec)
      content.layout(0, 0, width, height)
      // Take in what the layout moved before aligning the anchor, which scrolls from there.
      updateScrollOffset(0, 0)
      if (hasAnchor) positionMeasuredAnchor()
      scheduleEdgeCheck()
      if (snapshot != null) {
        val animator = recyclerView.itemAnimator
        if (animator == null) {
          completeSnapshot(generation)
        } else {
          animator.isRunning { completeSnapshot(generation) }
        }
      }
    } finally {
      isApplying = false
      shell.hasPendingLayout = isApplyScheduled
    }
  }

  private fun clearNativeDataSource() {
    needsClearDataSource = false
    recyclerView.stopScroll()
    recyclerView.itemAnimator?.endAnimations()
    val previousCount = items.size
    items = emptyList()
    if (isClosed) {
      recyclerView.adapter = null
    } else {
      adapter.notifyItemRangeRemoved(0, previousCount)
    }
  }

  private fun applySnapshotUpdate(snapshot: PendingSnapshot) {
    snapshotGeneration += 1
    val previous = items
    val previousById = previous.associateBy { it.descriptor.id }
    val next = snapshot.items.map { descriptor ->
      val previousItem = previousById[descriptor.id]
      val stableId = previousItem?.stableId ?: nextItemId++
      val viewType = viewTypes.getOrPut(descriptor.type) { viewTypes.size }
      CellItem(descriptor, stableId, viewType)
    }
    val difference = DiffUtil.calculateDiff(object : DiffUtil.Callback() {
      override fun getOldListSize(): Int = previous.size
      override fun getNewListSize(): Int = next.size

      override fun areItemsTheSame(oldItemPosition: Int, newItemPosition: Int): Boolean {
        return previous[oldItemPosition].descriptor.id == next[newItemPosition].descriptor.id
      }

      override fun areContentsTheSame(oldItemPosition: Int, newItemPosition: Int): Boolean {
        val oldItem = previous[oldItemPosition].descriptor
        val newItem = next[newItemPosition].descriptor
        return oldItem.version == newItem.version && oldItemPosition == newItemPosition
      }
    })
    recyclerView.itemAnimator?.endAnimations()
    if (snapshot.animated) {
      recyclerView.itemAnimator = itemAnimator
    } else {
      recyclerView.itemAnimator = null
    }
    items = next
    updateAnchorPosition()
    cellRenderer = snapshot.renderer
    snapshotCompletion = snapshot.onApplied
    difference.dispatchUpdatesTo(adapter)
  }

  private fun completeSnapshot(generation: Long) {
    if (snapshotGeneration != generation) return
    val completion = snapshotCompletion
    snapshotCompletion = null
    completion?.callSync()
    scheduleEdgeCheck()
  }

  override fun close() {
    if (isClosed) return
    isClosed = true
    onScroll = null
    startObserver = null
    endObserver = null
    trackedFirst.holder = null
    trackedLast.holder = null
    shell.onLayoutRequested = null
    clearRefreshControl()
    clearDataSource()
    RuntimeResources.unregister(this)
  }

  override fun dispose() {
    close()
    super.dispose()
  }

  private inner class CellAdapter : RecyclerView.Adapter<CellHolder>() {
    override fun getItemCount(): Int = items.size

    override fun getItemId(position: Int): Long = items[position].stableId

    override fun getItemViewType(position: Int): Int = items[position].viewType

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): CellHolder {
      val content = NitroViewGroup(parent.context)
      val state = ViewState(content)
      val container = HybridView(state)
      val view = CellView(parent.context, state)
      val width =
        if (horizontal) ViewGroup.LayoutParams.WRAP_CONTENT else ViewGroup.LayoutParams.MATCH_PARENT
      val height =
        if (horizontal) ViewGroup.LayoutParams.MATCH_PARENT else ViewGroup.LayoutParams.WRAP_CONTENT
      val parameters = RecyclerView.LayoutParams(width, height)
      view.layoutParams = parameters
      val cellId = nextCellId++
      return CellHolder(view, container, cellId)
    }

    override fun onBindViewHolder(holder: CellHolder, position: Int) {
      val renderer = cellRenderer ?: return
      val descriptor = items[position].descriptor
      val cellId = holder.cellId.toDouble()
      val index = position.toDouble()
      val content = holder.container.nativeState
      val availableWidth = if (horizontal) null else appliedCrossAxisSize
      val availableHeight = if (horizontal) appliedCrossAxisSize else null
      val width = descriptor.width ?: availableWidth
      val height = descriptor.height ?: availableHeight
      if (holder.constrainedWidth != width || holder.constrainedHeight != height) {
        holder.constrainedWidth = width
        holder.constrainedHeight = height
        val layoutWidth = width?.toFloat() ?: Float.NaN
        val layoutHeight = height?.toFloat() ?: Float.NaN
        content.layoutNode.setLayoutConstraints(layoutWidth, layoutHeight)
      }
      val frameWidth = width ?: content.layoutFrame.width
      val frameHeight = height ?: content.layoutFrame.height
      val frame = Frame(0.0, 0.0, frameWidth, frameHeight)
      if (content.layoutFrame != frame || content.view.isLayoutRequested) {
        content.setFrame(frame)
      }
      renderer.callSync(cellId, holder.container, descriptor.id, index)
    }
  }

  private data class CellItem(
    val descriptor: ListItemDescriptor,
    val stableId: Long,
    val viewType: Int,
  )

  /** Reports reaching one end of the list once per visit to its threshold and per row count. */
  private class EdgeObserver(
    private val threshold: Double,
    private val callback: Callback<(Double) -> Unit>,
    previous: EdgeObserver?,
  ) {
    // A replaced threshold or callback keeps what the previous observer already reported.
    private var reportedCount: Int? = previous?.reportedCount

    fun reset() {
      reportedCount = null
    }

    fun report(distance: Double, viewport: Double, count: Int) {
      if (distance > threshold * viewport) {
        reportedCount = null
        return
      }
      if (reportedCount == count) return
      reportedCount = count
      callback.callOnUI(distance)
    }
  }

  private class TrackedRow {
    var holder: RecyclerView.ViewHolder? = null
    var itemId = RecyclerView.NO_ID
    var start = 0L
  }

  private data class PendingSnapshot(
    val items: Array<ListItemDescriptor>,
    val animated: Boolean,
    val renderer: Callback<(Double, HybridViewSpec, String, Double) -> Unit>,
    val onApplied: Callback<() -> Unit>,
  )

  private class CellHolder(
    view: CellView,
    val container: HybridView,
    val cellId: Int,
  ) : RecyclerView.ViewHolder(view) {
    var constrainedWidth: Double? = null
    var constrainedHeight: Double? = null
  }

  private class CellView(context: Context, private val content: ViewState) : ViewGroup(context) {
    init {
      addView(content.view)
    }

    override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
      val pixelWidth = content.layoutFrame.width * content.density
      val pixelHeight = content.layoutFrame.height * content.density
      val naturalWidth = pixelWidth.roundToInt()
      val naturalHeight = pixelHeight.roundToInt()
      val width = naturalWidth.coerceAtLeast(0)
      val height = naturalHeight.coerceAtLeast(0)
      val measuredWidth = resolveSize(width, widthMeasureSpec)
      val measuredHeight = resolveSize(height, heightMeasureSpec)
      setMeasuredDimension(measuredWidth, measuredHeight)
      val contentWidthSpec = MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY)
      val contentHeightSpec = MeasureSpec.makeMeasureSpec(height, MeasureSpec.EXACTLY)
      content.view.measure(contentWidthSpec, contentHeightSpec)
    }

    override fun onLayout(changed: Boolean, l: Int, t: Int, r: Int, b: Int) {
      content.view.layout(0, 0, content.view.measuredWidth, content.view.measuredHeight)
    }
  }

  private class ListViewShell(context: Context) : NitroViewGroup(context) {
    override var hasPendingLayout = false
    var onLayoutRequested: (() -> Unit)? = null

    override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
      val width = MeasureSpec.getSize(widthMeasureSpec)
      val height = MeasureSpec.getSize(heightMeasureSpec)
      setMeasuredDimension(width, height)
    }

    override fun onLayout(changed: Boolean, l: Int, t: Int, r: Int, b: Int) {
      // Ancestor layout can run during React's commit; only the posted update drives cells.
      onLayoutRequested?.invoke()
    }
  }

  companion object : HybridListViewSpec.Companion {
    override fun constructor(queueMicrotask: Callback<(Callback<() -> Unit>) -> Unit>): HybridListView {
      val shell = ListViewShell(AndroidHost.context)
      val state = ViewState(shell)
      return HybridListView(shell, state)
    }
  }
}
