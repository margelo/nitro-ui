package com.margelo.nitro.renderer

import android.content.Context
import android.view.View
import android.view.ViewGroup
import androidx.recyclerview.widget.DefaultItemAnimator
import androidx.recyclerview.widget.DiffUtil
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.RuntimeResources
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
  private val adapter = CellAdapter()
  private val itemAnimator = DefaultItemAnimator()
  private val handler = createMainHandler()
  private var cellRenderer: Callback<(Double, HybridViewSpec, String, Double) -> Unit>? = null
  private var items = emptyList<CellItem>()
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

  private var endThreshold = 0.0
  private var onEndReached: Callback<() -> Unit>? = null
  private var lastEndCount = 0
  private var lastEndRange = 0
  private var endCheckScheduled = false
  private val endCheck = Runnable {
    endCheckScheduled = false
    checkEndReached()
  }
  private val endScrollListener = object : RecyclerView.OnScrollListener() {
    override fun onScrolled(recyclerView: RecyclerView, dx: Int, dy: Int) = scheduleEndCheck()
  }

  init {
    nativeState.bind(this)
    RuntimeResources.register(this)
    recyclerView.layoutManager = layoutManager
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

  override fun setHorizontal(horizontal: Boolean) {
    val orientation = if (horizontal) RecyclerView.HORIZONTAL else RecyclerView.VERTICAL
    layoutManager.orientation = orientation
  }

  override fun setEstimatedItemSize(size: Double?) = Unit

  override fun setEndReached(threshold: Double, callback: Callback<() -> Unit>) {
    require(threshold.isFinite() && threshold >= 0)
    if (onEndReached == null) recyclerView.addOnScrollListener(endScrollListener)
    endThreshold = threshold
    onEndReached = callback
    scheduleEndCheck()
  }

  override fun clearEndReached() {
    recyclerView.removeOnScrollListener(endScrollListener)
    handler.removeCallbacks(endCheck)
    endCheckScheduled = false
    onEndReached = null
    lastEndCount = 0
  }

  private fun scheduleEndCheck() {
    if (onEndReached == null || endCheckScheduled) return
    endCheckScheduled = true
    handler.post(endCheck)
  }

  private fun checkEndReached() {
    val callback = onEndReached ?: return
    if (snapshotCompletion != null || pendingSnapshot != null || isClosed) return
    val count = items.size
    if (count == 0) {
      lastEndCount = 0
      return
    }
    val range = if (horizontal) recyclerView.computeHorizontalScrollRange() else recyclerView.computeVerticalScrollRange()
    val extent = if (horizontal) recyclerView.computeHorizontalScrollExtent() else recyclerView.computeVerticalScrollExtent()
    val offset = if (horizontal) recyclerView.computeHorizontalScrollOffset() else recyclerView.computeVerticalScrollOffset()
    val viewport = if (horizontal) recyclerView.width - recyclerView.paddingLeft - recyclerView.paddingRight
      else recyclerView.height - recyclerView.paddingTop - recyclerView.paddingBottom
    if (viewport <= 0 || extent <= 0) return
    val reversed = horizontal && recyclerView.layoutDirection == View.LAYOUT_DIRECTION_RTL
    val distance = if (reversed) offset else range - extent - offset
    if (distance > viewport * endThreshold) {
      lastEndCount = 0
      return
    }
    if (lastEndCount != 0 && (count <= lastEndCount || range <= lastEndRange)) {
      if (count < lastEndCount) {
        lastEndCount = count
        lastEndRange = range
      }
      return
    }
    lastEndCount = count
    lastEndRange = range
    callback.callSync()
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
    clearEndReached()
    snapshotGeneration += 1
    pendingSnapshot = null
    snapshotCompletion = null
    cellRenderer = null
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
      val widthSpec = View.MeasureSpec.makeMeasureSpec(width, View.MeasureSpec.EXACTLY)
      val heightSpec = View.MeasureSpec.makeMeasureSpec(height, View.MeasureSpec.EXACTLY)
      recyclerView.measure(widthSpec, heightSpec)
      recyclerView.layout(0, 0, width, height)
      scheduleEndCheck()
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
    cellRenderer = snapshot.renderer
    snapshotCompletion = snapshot.onApplied
    difference.dispatchUpdatesTo(adapter)
  }

  private fun completeSnapshot(generation: Long) {
    if (snapshotGeneration != generation) return
    val completion = snapshotCompletion
    snapshotCompletion = null
    completion?.callSync()
    scheduleEndCheck()
  }

  override fun close() {
    if (isClosed) return
    isClosed = true
    shell.onLayoutRequested = null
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
      val layoutWidth = width?.toFloat() ?: Float.NaN
      val layoutHeight = height?.toFloat() ?: Float.NaN
      content.layoutNode.setLayoutConstraints(layoutWidth, layoutHeight)
      val frameWidth = width ?: content.layoutFrame.width
      val frameHeight = height ?: content.layoutFrame.height
      val frame = Frame(0.0, 0.0, frameWidth, frameHeight)
      content.setFrame(frame)
      renderer.callSync(cellId, holder.container, descriptor.id, index)
    }
  }

  private data class CellItem(
    val descriptor: ListItemDescriptor,
    val stableId: Long,
    val viewType: Int,
  )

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
  ) : RecyclerView.ViewHolder(view)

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
    override fun constructor(): HybridListView {
      val shell = ListViewShell(AndroidHost.context)
      val state = ViewState(shell)
      return HybridListView(shell, state)
    }
  }
}
