package com.margelo.nitro.renderer

import android.content.Context
import android.graphics.Canvas
import android.graphics.RenderNode
import android.graphics.drawable.Drawable
import android.os.Build
import android.view.View
import android.view.ViewGroup
import android.view.animation.AnimationUtils
import androidx.annotation.RequiresApi
import kotlin.math.max
import kotlin.math.min

class HybridNativeBlurTargetView
private constructor(
  override val nativeState: ViewState,
) : HybridNativeBlurTargetViewSpec(), NativeView, ViewOperations by nativeState {
  init {
    nativeState.bind(this)
  }

  companion object : HybridNativeBlurTargetViewSpec.Companion {
    override fun constructor(): HybridNativeBlurTargetView {
      return HybridNativeBlurTargetView(ViewState(BlurTargetGroup(AndroidHost.context)))
    }
  }
}

internal class BlurTargetGroup(context: Context) : NitroViewGroup(context) {
  var drawingRevision: Int = 0
    private set

  /** Layer chains shared by the uniform blur views over this view, by radius in pixels. */
  private val sharedBackdrops = HashMap<Float, SharedBackdrop>()

  /** The chain that uniform blur views of `radius` over this view share, hosted in `parent`'s overlay. */
  internal fun sharedBackdrop(radius: Float, parent: ViewGroup): SharedBackdrop {
    val current = sharedBackdrops[radius]
    if (current != null && current.host === parent) return current
    // This view moved to another parent. Its blur views leave the old chain on their next frame.
    current?.release()
    return SharedBackdrop(this, radius, parent).also { sharedBackdrops[radius] = it }
  }

  /** Called by a shared backdrop that lost its last member. */
  internal fun forgetSharedBackdrop(radius: Float, backdrop: SharedBackdrop) {
    if (sharedBackdrops[radius] === backdrop) sharedBackdrops.remove(radius)
  }

  /**
   * A blur view over this view on the layer path: the chain it needs, one per uniform `radius` in pixels or one of its
   * own when `progressive`, and whether it stays clear of the others, see [sharesLayerChain].
   */
  private class LayerView(var radius: Float, var progressive: Boolean, var maximum: Float) {
    var isolated = false

    /** Whether [isolated] was decided before, so that only a view that left the shared chain waits [REJOIN_FRAMES]. */
    var decided = false

    /** The frame whose decision included this view. */
    var decidedAt = -1L

    /** Frames in a row that a view off the shared chain has kept clear of the others, see [REJOIN_FRAMES]. */
    var clearFrames = 0

    /** Where the view was at the last decision, to tell a view that moves from one that stays. */
    var lastLeft = Float.NaN
    var lastTop = Float.NaN
    var lastWidth = Float.NaN
    var lastHeight = Float.NaN
    var moved = false
  }

  private val layerViews = java.util.WeakHashMap<View, LayerView>()
  private var decidedAt = -1L
  private var sharing = false
  private var chainRadii = FloatArray(8)

  /**
   * Records the chain `view` needs on the layer path, or with `onLayers` false that it left the path. A blur view
   * reports itself when it gets its radii, so that the first frame decides with every view, and on every frame after.
   */
  internal fun reportLayerKind(view: View, onLayers: Boolean, radius: Float = 0f, progressive: Boolean = false, maximum: Float = radius) {
    if (!onLayers) {
      if (layerViews.remove(view) != null) kindsChanged = true
      return
    }
    val current = layerViews[view]
    if (current == null) {
      layerViews[view] = LayerView(radius, progressive, maximum)
      kindsChanged = true
    } else if (current.radius != radius || current.progressive != progressive || current.maximum != maximum) {
      current.radius = radius
      current.progressive = progressive
      current.maximum = maximum
      kindsChanged = true
    }
  }

  /** Whether a view joined or left the layer path or changed its chain since the views last could not share. */
  private var kindsChanged = true

  /**
   * The union of the blur views over this view on the layer path in this frame, in the parent's coordinates, shared or
   * not, so that a view leaving or rejoining the shared chain does not change its area. See [sharesLayerChain].
   */
  internal val sharedArea = android.graphics.RectF()

  /** The largest radius, in pixels, of the blur views over this view on the layer path in this frame. */
  internal var sharedMaximumRadius = 0f
    private set

  /**
   * Whether `view` draws the [MultiBackdrop] that the blur views over this view share in this frame. They share it while
   * the blur views over this view on the layer path need more than [SEPARATE_CHAINS] chains, and until they need
   * [LEAVE_CHAINS] or fewer, so that a view that changes its radius, scales or hides for a moment does not move the
   * others between chains. Views that overlap, or come within [MINIMUM_GAP_DP] of each other, cannot both draw the
   * shared chain: it gives each texel one view's mix of levels, which would be the wrong one where two views overlap and
   * would blend into each other where they touch. The fewest views needed leave for chains of their own, and of two
   * the one that moves, so a sheet sliding over cards leaves rather than the cards. A view that left rejoins after
   * [REJOIN_FRAMES] frames in a row clear of every other view. It is decided once per frame, at the first blur view's
   * update, before any view moves between chains.
   */
  internal fun sharesLayerChain(view: View): Boolean {
    val frame = AnimationUtils.currentAnimationTimeMillis()
    if (frame != decidedAt) {
      decidedAt = frame
      decideSharing(frame)
    }
    val kind = layerViews[view] ?: return false
    // A view that came back to the layer path after this frame's decision, as one that stops scaling does, is placed
    // now rather than on a chain of its own for one frame.
    if (kind.decidedAt != frame) decideLate(view, kind, frame)
    return sharing && kind.isolated
  }

  /** Whether `view` draws the shared chain as this frame's decision stands, without deciding anything. */
  internal fun drawsSharedChain(view: View): Boolean = sharing && layerViews[view]?.isolated == true

  /** Whether `view` can take the layer path in this frame, as the blur view's update decides. */
  private fun laysOut(view: View): Boolean {
    // The blur view draws after this view, in the same parent, as the blur view's update requires.
    val group = parent as? ViewGroup ?: return false
    return view.parent === group && group.indexOfChild(this) < group.indexOfChild(view) && laysOutHere(view)
  }

  /** [laysOut] for a sibling known to draw after this view. */
  private fun laysOutHere(view: View): Boolean =
    view.isShown && view.width > 0 && view.height > 0 && view.scaleX == 1f && view.scaleY == 1f && view.rotation == 0f &&
      view.rotationX == 0f && view.rotationY == 0f && z <= view.z

  /** Places a view that this frame's decision left out: on the shared chain only while it keeps clear of every other one. */
  private fun decideLate(view: View, kind: LayerView, frame: Long) {
    kind.decidedAt = frame
    if (!sharing) return
    var count = 0
    for (other in layerViews.keys) if (other !== view && laysOut(other)) count = gather(other, count)
    val gap = gapTo(view, count)
    gathered.fill(null, 0, count)
    kind.isolated = gap >= MINIMUM_GAP_DP * resources.displayMetrics.density && (kind.isolated || !kind.decided)
    kind.clearFrames = 0
    kind.decided = true
  }

  /** How far `view` keeps from the nearest of the first `count` gathered views: negative where they overlap. */
  private fun gapTo(view: View, count: Int): Float {
    val left = view.left + view.translationX
    val top = view.top + view.translationY
    var gap = Float.MAX_VALUE
    for (index in 0 until count) gap = min(gap, gapBetween(left, top, left + view.width, top + view.height, index))
    return gap
  }

  /** How far gathered view `at` keeps from the nearest other of the first `count`. */
  private fun gapAt(at: Int, count: Int): Float {
    var gap = Float.MAX_VALUE
    for (index in 0 until count) if (index != at) gap = min(gap, gapBetween(at, index))
    return gap
  }

  private fun gapBetween(first: Int, second: Int): Float =
    gapBetween(bounds[first * 4], bounds[first * 4 + 1], bounds[first * 4 + 2], bounds[first * 4 + 3], second)

  private fun gapBetween(left: Float, top: Float, right: Float, bottom: Float, index: Int): Float {
    val at = index * 4
    return max(max(bounds[at] - right, left - bounds[at + 2]), max(bounds[at + 1] - bottom, top - bounds[at + 3]))
  }

  /** Records where `view` is at position `count` of [gathered] and [bounds]. Returns the next position. */
  private fun gather(view: View, count: Int): Int {
    if (gathered.size == count) gathered = gathered.copyOf(count * 2)
    if (bounds.size < count * 4 + 4) bounds = bounds.copyOf(count * 8 + 8)
    gathered[count] = view
    val left = view.left + view.translationX
    val top = view.top + view.translationY
    bounds[count * 4] = left
    bounds[count * 4 + 1] = top
    bounds[count * 4 + 2] = left + view.width
    bounds[count * 4 + 3] = top + view.height
    return count + 1
  }

  private var gathered = arrayOfNulls<View>(8)
  private var bounds = FloatArray(32)
  private var kinds = arrayOfNulls<LayerView>(8)
  private var conflicts = IntArray(8)

  private fun decideSharing(frame: Long) {
    // Views that keep separate chains only need a decision when they could need more chains than before: one radius
    // over many views then costs the main thread nothing per frame. Views that could share keep deciding on every frame
    // until they do, because a view that got its radius before it was attached or laid out counts here but not below.
    if (!sharing) {
      if (!kindsChanged) return
      if (chainsOf(layerViews.values) <= SEPARATE_CHAINS) {
        kindsChanged = false
        return
      }
    }
    var views = 0
    // The blur views draw after this view in the same parent, so one pass over the siblings after it finds them in
    // drawing order, without looking up each one's index.
    val group = parent as? ViewGroup
    if (group != null && layerViews.isNotEmpty()) {
      for (index in group.indexOfChild(this) + 1 until group.childCount) {
        val view = group.getChildAt(index)
        if (layerViews.containsKey(view) && laysOutHere(view)) views = gather(view, views)
      }
    }
    if (kinds.size < views) {
      kinds = arrayOfNulls(gathered.size)
      conflicts = IntArray(gathered.size)
    }
    sharedArea.setEmpty()
    sharedMaximumRadius = 0f
    if (chainRadii.size < views) chainRadii = FloatArray(gathered.size)
    for (index in 0 until views) {
      val kind = layerViews[gathered[index]]!!
      kinds[index] = kind
      val at = index * 4
      val width = bounds[at + 2] - bounds[at]
      val height = bounds[at + 3] - bounds[at + 1]
      kind.moved = bounds[at] != kind.lastLeft || bounds[at + 1] != kind.lastTop || width != kind.lastWidth || height != kind.lastHeight
      kind.lastLeft = bounds[at]
      kind.lastTop = bounds[at + 1]
      kind.lastWidth = width
      kind.lastHeight = height
      // Every view on the layer path counts towards the chains and the shared chain's area, shared or not, so that a view
      // leaving or rejoining moves only itself.
      chainRadii[index] = if (kind.progressive) Float.NaN else kind.radius
      sharedArea.union(bounds[at], bounds[at + 1], bounds[at + 2], bounds[at + 3])
      sharedMaximumRadius = max(sharedMaximumRadius, kind.maximum)
    }
    // Distinct uniform radii, plus one chain per progressive view.
    var chains = 0
    var uniform = 0
    for (index in 0 until views) if (chainRadii[index].isNaN()) chains++ else chainRadii[uniform++] = chainRadii[index]
    java.util.Arrays.sort(chainRadii, 0, uniform)
    for (index in 0 until uniform) if (index == 0 || chainRadii[index] != chainRadii[index - 1]) chains++
    val wasSharing = sharing
    sharing = if (sharing) chains > LEAVE_CHAINS else chains > SEPARATE_CHAINS
    // Views that were off the shared chain when the views stopped sharing start over, so that they do not wait to rejoin
    // when sharing starts again.
    if (wasSharing && !sharing) {
      for (kind in layerViews.values) {
        kind.decided = false
        kind.isolated = false
        kind.clearFrames = 0
      }
    }
    // Who keeps clear of whom only matters while the views share. It compares every pair, which for 72 views cost the
    // main thread about a millisecond per frame on a Redmi Note 5.
    if (sharing) {
      decideIsolation(views, frame)
    } else {
      for (index in 0 until views) kinds[index]!!.decidedAt = frame
    }
    gathered.fill(null, 0, views)
    kinds.fill(null, 0, views)
  }

  /** How many chains `views` need on their own: one per distinct uniform radius, plus one per progressive view. */
  private fun chainsOf(views: Collection<LayerView>): Int {
    if (chainRadii.size < views.size) chainRadii = FloatArray(views.size * 2)
    var chains = 0
    var uniform = 0
    for (kind in views) if (kind.progressive) chains++ else chainRadii[uniform++] = kind.radius
    java.util.Arrays.sort(chainRadii, 0, uniform)
    for (index in 0 until uniform) if (index == 0 || chainRadii[index] != chainRadii[index - 1]) chains++
    return chains
  }

  /**
   * Decides which of the first `count` gathered views draw the shared chain. A view off it rejoins after keeping clear of
   * every other view for [REJOIN_FRAMES] frames. Of the others, while two are closer than [MINIMUM_GAP_DP], the one
   * closest to the most others leaves; between equals the one that moved, as a sheet sliding over cards one by one
   * does, then the smaller one, whose own chain costs less.
   */
  private fun decideIsolation(count: Int, frame: Long) {
    val minimum = MINIMUM_GAP_DP * resources.displayMetrics.density
    for (index in 0 until count) {
      val kind = kinds[index]!!
      kind.decidedAt = frame
      if (!kind.decided || kind.isolated) {
        kind.isolated = true
        continue
      }
      kind.clearFrames = if (gapAt(index, count) >= minimum) kind.clearFrames + 1 else 0
      kind.isolated = kind.clearFrames >= REJOIN_FRAMES
      // Frames keep coming until the view has rejoined, so that a screen that goes still right after does not leave it
      // on a chain of its own until something else draws.
      if (kind.clearFrames > 0 && !kind.isolated) gathered[index]?.postInvalidateOnAnimation()
    }
    // Conflicts between views that would draw the shared chain, then the fewest views out until none is left.
    for (index in 0 until count) {
      conflicts[index] = 0
      if (!kinds[index]!!.isolated) continue
      for (other in 0 until count) if (other != index && kinds[other]!!.isolated && gapBetween(index, other) < minimum) conflicts[index]++
    }
    while (true) {
      var out = -1
      for (index in 0 until count) {
        if (conflicts[index] == 0) continue
        if (out == -1 || leavesBefore(index, out)) out = index
      }
      if (out == -1) break
      kinds[out]!!.isolated = false
      conflicts[out] = 0
      for (other in 0 until count) if (conflicts[other] > 0 && gapBetween(out, other) < minimum) conflicts[other]--
    }
    for (index in 0 until count) {
      val kind = kinds[index]!!
      if (kind.isolated) kind.clearFrames = 0
      kind.decided = true
    }
  }

  /** Whether gathered view `index` should leave the shared chain before view `other`, see [decideIsolation]. */
  private fun leavesBefore(index: Int, other: Int): Boolean {
    if (conflicts[index] != conflicts[other]) return conflicts[index] > conflicts[other]
    val moved = kinds[index]!!.moved
    if (moved != kinds[other]!!.moved) return moved
    return areaAt(index) < areaAt(other)
  }

  private fun areaAt(index: Int): Float =
    (bounds[index * 4 + 2] - bounds[index * 4]) * (bounds[index * 4 + 3] - bounds[index * 4 + 1])

  private var multiBackdrop: MultiBackdrop? = null

  /** The chain that the blur views over this view share when [sharesLayerChain], hosted in `parent`'s overlay. */
  internal fun multiBackdrop(parent: ViewGroup): MultiBackdrop {
    val current = multiBackdrop
    if (current != null && current.host === parent) return current
    current?.release()
    return MultiBackdrop(this, parent).also { multiBackdrop = it }
  }

  /** Called by the shared chain of several radii when it lost its last member. */
  internal fun forgetMultiBackdrop(backdrop: MultiBackdrop) {
    if (multiBackdrop === backdrop) multiBackdrop = null
  }

  /** CPU blurs shared by the uniform blur views over this view that take the CPU path, by radius in pixels. */
  private val sharedCpuBackdrops = HashMap<Float, SharedCpuBackdrop>()

  /** The CPU blur that uniform blur views of `radius` over this view share, in `parent`'s coordinates. */
  internal fun sharedCpuBackdrop(radius: Float, parent: ViewGroup): SharedCpuBackdrop {
    val current = sharedCpuBackdrops[radius]
    if (current != null && current.host === parent) return current
    current?.release()
    sharedCpuVersion++
    return SharedCpuBackdrop(this, radius, parent).also { sharedCpuBackdrops[radius] = it }
  }

  /** Changes whenever a CPU blur over this view, or one of its members, joins or leaves. See [SharedCpuCapture.update]. */
  internal var sharedCpuVersion = 0

  /** Called by a shared CPU blur that lost its last member. */
  internal fun forgetSharedCpuBackdrop(radius: Float, backdrop: SharedCpuBackdrop) {
    if (sharedCpuBackdrops[radius] === backdrop) sharedCpuBackdrops.remove(radius)
    sharedCpuVersion++
    // A single group does not share the capture.
    if (sharedCpuBackdrops.size < 2) releaseSharedCpuCapture()
  }

  /**
   * Drops the shared capture's bitmaps while no two groups share it: in a later frame while a group is left, which may
   * have blurred from it in this one, and now when none is.
   */
  internal fun releaseSharedCpuCapture() {
    val capture = sharedCapture ?: return
    if (sharedCpuBackdrops.isEmpty()) {
      capture.drop()
      sharedCapture = null
    } else {
      capture.release()
    }
  }

  /** The CPU blurs of every radius over this view, for [SharedCpuCapture]. */
  internal val sharedCpuGroups: Collection<SharedCpuBackdrop> get() = sharedCpuBackdrops.values

  private var sharedCapture: SharedCpuCapture? = null

  /** The one software capture that the shared CPU blurs of all radii in `parent` blur from. */
  internal fun sharedCpuCapture(parent: ViewGroup): SharedCpuCapture {
    val current = sharedCapture
    if (current != null && current.host === parent) return current
    return SharedCpuCapture(parent).also { sharedCapture = it }
  }

  companion object {
    /**
     * The most chains, one per radius or per progressive view, that blur views over one source keep for themselves.
     * Each chain costs the RenderThread a few milliseconds per frame on older phones; with more, they share one. The
     * shared chain covers the union of the views, so it pays from two chains for views close together, as in a grid,
     * but costs about 2 ms more per frame on a Redmi Note 5 for three to five views spread over the screen, such as a
     * header, a tab bar and a sheet. From four chains it saved 2.7 to 6 ms in a grid.
     */
    const val SEPARATE_CHAINS = 3

    /** The views that shared one chain keep it until they need this many chains or fewer. */
    const val LEAVE_CHAINS = 2

    /**
     * How far, in dp, a view keeps from every other blur view over the same source to share the chain. The coarse
     * levels' masks are magnified bilinearly, so two views that touch would each show the other's mix of levels over
     * their last few dp, a soft band where each has its own strength on a chain of its own. The band fades with the
     * gap and with the difference in strength: views of 12 and 24 dp 6 dp apart differ from their own chains by up to
     * 12 of 255 next to the gap on a Redmi Note 5, 2 at 18 dp. A gap of a coarse texel or two would avoid it, but would
     * keep grids with the usual 8 to 16 dp gutters off the shared chain.
     */
    const val MINIMUM_GAP_DP = 3f

    /**
     * Frames in a row that a view which left the shared chain must keep [MINIMUM_GAP_DP] from every other view before it
     * shares the chain again, so that a view moving back and forth near the gap does not hop on every pass.
     */
    const val REJOIN_FRAMES = 10
  }

  private var underlayRevision = -1
  private var underlayParent: java.lang.ref.WeakReference<android.view.ViewParent>? = null
  private var underlay = 0

  /**
   * The colour that captures of this view start from, see [BackdropUnderlay]. It is resolved again only after a
   * background colour changed somewhere or this view moved to another parent.
   */
  val underlayColor: Int
    get() {
      val currentParent = parent
      if (underlayRevision != BackdropUnderlay.revision || underlayParent?.get() !== currentParent) {
        underlayRevision = BackdropUnderlay.revision
        underlayParent = currentParent?.let { java.lang.ref.WeakReference(it) }
        underlay = BackdropUnderlay.resolve(this)
      }
      return underlay
    }

  override fun onDescendantInvalidated(child: View, target: View) {
    drawingRevision++
    super.onDescendantInvalidated(child, target)
  }

  override fun invalidateDrawable(drawable: Drawable) {
    drawingRevision++
    super.invalidateDrawable(drawable)
  }

  override fun onLayout(changed: Boolean, l: Int, t: Int, r: Int, b: Int) {
    drawingRevision++
    super.onLayout(changed, l, t, r, b)
  }

  @get:RequiresApi(31)
  val sourceNode: RenderNode by lazy {
    RenderNode("Nitro blur source").apply { setClipToBounds(false) }
  }

  init {
    setWillNotDraw(false)
  }

  override fun draw(canvas: Canvas) {
    if (Build.VERSION.SDK_INT < 31 || !canvas.isHardwareAccelerated || width == 0 || height == 0) {
      super.draw(canvas)
      return
    }
    // Both the original view and the blur use the same display list, including its child nodes.
    val source = sourceNode
    source.setPosition(0, 0, width, height)
    val recording = source.beginRecording()
    try {
      super.draw(recording)
    } finally {
      source.endRecording()
    }
    canvas.drawRenderNode(source)
  }

  override fun onDetachedFromWindow() {
    if (Build.VERSION.SDK_INT >= 31) {
      sourceNode.discardDisplayList()
      invalidate()
    }
    super.onDetachedFromWindow()
  }
}
