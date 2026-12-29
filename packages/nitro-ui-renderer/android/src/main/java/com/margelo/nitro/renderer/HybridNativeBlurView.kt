package com.margelo.nitro.renderer

import android.content.Context
import android.graphics.Canvas
import android.graphics.Matrix
import android.graphics.Outline
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.RenderNode
import android.os.Build
import android.view.View
import android.view.ViewGroup
import android.view.ViewTreeObserver
import androidx.annotation.RequiresApi
import java.lang.ref.WeakReference
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.round

class HybridNativeBlurView
private constructor(
  override val nativeState: ViewState,
  private val blurView: BlurGroup,
) : HybridNativeBlurViewSpec(), NativeView, ViewOperations by nativeState {
  override var material: BlurMaterial? = BlurMaterial.SYSTEMMATERIAL

  override fun setAndroidBlur(target: HybridNativeBlurTargetViewSpec?, radii: BlurRadii?) {
    val source = (target as? HybridNativeBlurTargetView)?.nativeState?.view as? BlurTargetGroup
    blurView.setBlur(source, radii)
  }

  init {
    nativeState.bind(this)
  }

  companion object : HybridNativeBlurViewSpec.Companion {
    override fun constructor(): HybridNativeBlurView {
      val view = BlurGroup(AndroidHost.context)
      return HybridNativeBlurView(ViewState(view), view)
    }
  }
}

/** How a blur view produces its backdrop. */
internal enum class BackdropPath {
  /** `RenderEffect` on the backdrop's display list, from API 31. */
  EFFECT,

  /** A chain of HWUI hardware layers, see [LayerBackdropRenderer]. */
  LAYERS,

  /** Software capture and a native blur on the UI thread, see [CpuBackdropRenderer]. */
  CPU,
}

private class BlurGroup(context: Context) : NitroViewGroup(context) {
  private var target: WeakReference<BlurTargetGroup>? = null
  private var radii: BlurRadii? = null
  private var path: BackdropPath? = null
  private var effect: EffectBackdropRenderer? = null
  private var layers: LayerBackdropRenderer? = null
  private var shared: SharedBackdrop? = null
  private var multi: MultiBackdrop? = null
  private var sharedCpu: SharedCpuBackdrop? = null
  private var cpu: CpuBackdropRenderer? = null
  /** Where this view last drew a shared output, relative to the shared area. A translation does not record it again. */
  private var drawnX = Float.NaN
  private var drawnY = Float.NaN
  private var observer: ViewTreeObserver? = null
  private val clip = Path()
  private val bounds = RectF()
  private val outline = Outline()
  private val preDraw = ViewTreeObserver.OnPreDrawListener {
    prepare()
    true
  }

  init {
    setWillNotDraw(false)
  }

  fun setBlur(source: BlurTargetGroup?, options: BlurRadii?) {
    if (target?.get() === source && radii == options) return
    val previous = target?.get()
    if (previous !== source) previous?.reportLayerKind(this, false)
    target = source?.let { WeakReference(it) }
    radii = options
    // New radii over the same source keep the shared chain of several radii; the next update moves this view to the
    // chains and CPU blurs of its new radius. No blur at all, or a radius of 0, stops the updates, so it leaves them now.
    val blurs = options != null && (options.startRadius > 0.0 || options.endRadius > 0.0)
    if (previous !== source || !blurs) release()
    // Report the chain this view will likely need now, so that the first frame decides with every view. Its first
    // update corrects it, and the source leaves out views that cannot take the layer path in that frame.
    if (source != null && options != null && blurs) {
      val density = (tag as ViewState).density
      val start = (options.startRadius * density).coerceIn(0.0, MAXIMUM_RADIUS).toFloat()
      val end = (options.endRadius * density).coerceIn(0.0, MAXIMUM_RADIUS).toFloat()
      val layers = !AndroidHost.disableLayerBlur && (Build.VERSION.SDK_INT < 31 || Build.VERSION.SDK_INT < 33 && start != end)
      source.reportLayerKind(this, layers, start, start != end, max(start, end))
    } else {
      source?.reportLayerKind(this, false)
    }
    updateObserver()
    invalidate()
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    updateObserver()
  }

  override fun onDetachedFromWindow() {
    stopObserving()
    target?.get()?.reportLayerKind(this, false)
    release()
    super.onDetachedFromWindow()
  }

  /**
   * Chooses how the next hardware-accelerated frame draws the backdrop and brings that path up to date.
   * This is the only place that picks a path. [draw] follows it, except that a canvas without hardware
   * acceleration always takes the CPU path, computed on demand.
   */
  private fun prepare() {
    val options = parameters()
    val source = if (options != null) findSource() else null
    if (source == null || options == null || !isShown) {
      target?.get()?.reportLayerKind(this, false)
      if (release()) invalidate()
      return
    }
    var tooLarge = false
    var next = when {
      !isHardwareAccelerated -> null
      Build.VERSION.SDK_INT >= 33 || Build.VERSION.SDK_INT >= 31 && options.isUniform -> BackdropPath.EFFECT
      // A scale or rotation of the blur view itself would need the layers resampled through its inverse.
      AndroidHost.disableLayerBlur || scaleX != 1f || scaleY != 1f || rotation != 0f || rotationX != 0f || rotationY != 0f -> BackdropPath.CPU
      else -> BackdropPath.LAYERS
    }
    // Views that need more chains than the source keeps apart share one chain for all their radii instead.
    source.reportLayerKind(this, next == BackdropPath.LAYERS, options.start, !options.isUniform, options.maximumRadius)
    val many = next == BackdropPath.LAYERS && source.sharesLayerChain(this)
    if (!many && leaveMulti()) invalidate()
    if (many) {
      if (leaveShared()) invalidate()
      if (layers?.release() == true) invalidate()
      val backdrop = source.multiBackdrop(parent as ViewGroup)
      if (multi !== backdrop) {
        leaveMulti()
        multi = backdrop
        invalidate()
      }
      backdrop.join(this, options)
      if (!backdrop.update(source, maximumLayerSize)) {
        next = BackdropPath.CPU
        tooLarge = true
      } else if (backdrop.offsetX(this) != drawnX || backdrop.offsetY(this) != drawnY) {
        invalidate()
      }
    } else if (next == BackdropPath.LAYERS && options.isUniform) {
      // Uniform blur views over the same source with the same radius share one chain. findSource checked that
      // this view and the source have the same parent.
      val backdrop = source.sharedBackdrop(options.start, parent as ViewGroup)
      if (shared !== backdrop) {
        leaveShared()
        if (layers?.release() == true) invalidate()
        backdrop.join(this)
        shared = backdrop
        invalidate()
      }
      // The chain needs every layer to fit into a texture. A view whose shared chain does not fit stays a member, so
      // that it neither joins nor leaves on every frame, and takes the CPU path until the chain fits again.
      if (!backdrop.update(source, options, maximumLayerSize)) {
        next = BackdropPath.CPU
        tooLarge = true
      } else if (backdrop.offsetX(this) != drawnX || backdrop.offsetY(this) != drawnY) {
        invalidate()
      }
    } else if (next == BackdropPath.LAYERS) {
      if (leaveShared()) invalidate()
      val renderer = layers ?: LayerBackdropRenderer(this).also { layers = it }
      when (renderer.update(source, left + translationX, top + translationY, width, height, options, maximumLayerSize)) {
        LayerBackdropRenderer.Result.UNCHANGED -> Unit
        LayerBackdropRenderer.Result.CHANGED -> invalidate()
        LayerBackdropRenderer.Result.TOO_LARGE -> next = BackdropPath.CPU
      }
    }
    if (next != BackdropPath.LAYERS && !tooLarge && leaveShared()) invalidate()
    if (next != BackdropPath.LAYERS && !tooLarge && leaveMulti()) invalidate()
    // Uniform views whose own transform is a translation share one CPU blur. Others keep their own.
    val shareCpu = next == BackdropPath.CPU && options.isUniform && scaleX == 1f && scaleY == 1f && rotation == 0f &&
      rotationX == 0f && rotationY == 0f
    if (!shareCpu && leaveSharedCpu()) invalidate()
    if (next != BackdropPath.LAYERS && layers?.release() == true) invalidate()
    // Without hardware acceleration every draw computes the CPU blur and keeps it for the next one.
    if (next != BackdropPath.CPU && next != null && cpu?.clear() == true) invalidate()
    if (next != BackdropPath.EFFECT && Build.VERSION.SDK_INT >= 31 && effect?.updateSource(null, this) == true) invalidate()
    when (next) {
      BackdropPath.EFFECT -> {
        val renderer = effect ?: EffectBackdropRenderer().also { effect = it }
        if (renderer.updateSource(source, this)) invalidate()
      }
      BackdropPath.CPU -> if (shareCpu) {
        if (cpu?.clear() == true) invalidate()
        val backdrop = source.sharedCpuBackdrop(options.start, parent as ViewGroup)
        if (sharedCpu !== backdrop) {
          leaveSharedCpu()
          backdrop.join(this)
          sharedCpu = backdrop
          invalidate()
        }
        backdrop.update(source, options)
        if (backdrop.offsetX(this) != drawnX || backdrop.offsetY(this) != drawnY) invalidate()
      } else {
        val renderer = cpu ?: CpuBackdropRenderer().also { cpu = it }
        if (renderer.update(source, this, options)) invalidate()
      }
      else -> Unit
    }
    if (path != next) invalidate()
    path = next
  }

  override fun draw(canvas: Canvas) {
    val options = parameters()
    val source = if (options != null) findSource() else null
    if (source != null && options != null) {
      val save = canvas.save()
      clipBackdrop(canvas)
      if (!canvas.isHardwareAccelerated) {
        // A software draw, for example into a bitmap, cannot replay hardware layers or render effects.
        val renderer = cpu ?: CpuBackdropRenderer().also { cpu = it }
        renderer.update(source, this, options)
        renderer.draw(canvas, options)
      } else {
        maximumLayerSize = canvas.maximumBitmapWidth.coerceAtMost(canvas.maximumBitmapHeight)
        when (path) {
          BackdropPath.EFFECT -> if (Build.VERSION.SDK_INT >= 31) effect?.draw(canvas, source, options)
          BackdropPath.LAYERS -> {
            val backdrop = shared
            val many = multi
            if (many != null) {
              drawnX = many.offsetX(this)
              drawnY = many.offsetY(this)
              many.draw(canvas, this) { drawChild(canvas, it, drawingTime) }
            } else if (backdrop != null) {
              drawnX = backdrop.offsetX(this)
              drawnY = backdrop.offsetY(this)
              backdrop.draw(canvas, this) { drawChild(canvas, it, drawingTime) }
            } else {
              layers?.draw(canvas, 0f, 0f) { drawChild(canvas, it, drawingTime) }
            }
          }
          BackdropPath.CPU -> {
            val backdrop = sharedCpu
            if (backdrop != null) {
              drawnX = backdrop.offsetX(this)
              drawnY = backdrop.offsetY(this)
              backdrop.draw(canvas, this)
            } else {
              cpu?.draw(canvas, options)
            }
          }
          null -> Unit
        }
      }
      canvas.restoreToCount(save)
    }
    super.draw(canvas)
  }

  /** Leaves the shared chain. Returns whether this view was drawing it. */
  private fun leaveShared(): Boolean {
    val backdrop = shared ?: return false
    shared = null
    backdrop.leave(this)
    return true
  }

  /** Leaves the chain shared by views of several radii. Returns whether this view was drawing it. */
  private fun leaveMulti(): Boolean {
    val backdrop = multi ?: return false
    multi = null
    backdrop.leave(this)
    return true
  }

  /** Leaves the shared CPU blur. Returns whether this view was drawing it. */
  private fun leaveSharedCpu(): Boolean {
    val backdrop = sharedCpu ?: return false
    sharedCpu = null
    backdrop.leave(this)
    return true
  }

  /** Releases every renderer. Returns whether anything had been drawn. */
  private fun release(): Boolean {
    val leftChain = leaveShared() or leaveSharedCpu() or leaveMulti()
    val layered = layers?.release() == true || leftChain
    val computed = cpu?.clear() == true
    val effected = Build.VERSION.SDK_INT >= 31 && effect?.updateSource(null, this) == true
    effect = null
    path = null
    return layered || computed || effected
  }

  private fun parameters(): BackdropParameters? {
    val options = radii ?: return null
    if (width <= 0 || height <= 0) return null
    val density = (tag as ViewState).density
    val start = (options.startRadius * density).coerceIn(0.0, MAXIMUM_RADIUS).toFloat()
    val end = (options.endRadius * density).coerceIn(0.0, MAXIMUM_RADIUS).toFloat()
    if (start == 0f && end == 0f) return null
    // The axis only matters for a progressive blur. One value for uniform blur keeps views that share a radius on one
    // chain and one CPU bitmap.
    return BackdropParameters(if (start == end) BlurAxis.VERTICAL else options.axis, start, end, width, height)
  }

  private fun clipBackdrop(canvas: Canvas) {
    bounds.set(0f, 0f, width.toFloat(), height.toFloat())
    val state = tag as ViewState
    if (state.clipsToBounds && state.cornerPixels.any { it > 0f } && !outlineClips()) {
      clip.rewind()
      clip.addRoundRect(bounds, state.cornerPixels, Path.Direction.CW)
      canvas.clipPath(clip)
    } else {
      canvas.clipRect(bounds)
    }
  }

  /**
   * Whether the view's outline already clips everything it draws, the backdrop included. Rounded views with
   * `overflow: hidden` clip to their outline (see `ViewState.updateClipping`), and HWUI clips a round-rect outline
   * with an antialiased analytic shape. A `Canvas.clipPath` on top of that costs far more before Android 11, where
   * it becomes a stencil mask drawn again for every blur view in every frame: Android 8 clips paths with the stencil
   * buffer, and Android 9 and 10 hand the path to Skia without antialiasing, whose analytic round-rect clip takes
   * only antialiased shapes. An outline that cannot clip, such as the path that different radii per corner make
   * before Android 13, leaves the clip path to this view.
   */
  private fun outlineClips(): Boolean {
    if (!clipToOutline) return false
    val provider = outlineProvider ?: return false
    outline.setEmpty()
    provider.getOutline(this, outline)
    return !outline.isEmpty && outline.canClip()
  }

  private fun findSource(): BlurTargetGroup? {
    val source = target?.get() ?: return null
    val group = parent as? ViewGroup ?: return null
    if (source.parent !== group || !source.isShown || source.alpha <= 0f || source.width == 0 || source.height == 0) return null
    // The source must have drawn earlier and cannot contain this blur, which would form a display-list cycle.
    if (source.z > z || group.indexOfChild(source) >= group.indexOfChild(this)) return null
    return source
  }

  private fun updateObserver() {
    val options = radii
    if (!isAttachedToWindow || target?.get() == null || options == null || options.startRadius == 0.0 && options.endRadius == 0.0) {
      stopObserving()
      return
    }
    if (observer != null) return
    val current = viewTreeObserver
    current.addOnPreDrawListener(preDraw)
    observer = current
  }

  private fun stopObserving() {
    observer?.takeIf { it.isAlive }?.removeOnPreDrawListener(preDraw)
    observer = null
  }

  companion object {
    /**
     * The largest texture side the GPU accepts, read from the first hardware canvas. Until then, 2048 is
     * the minimum that OpenGL ES 3.0 guarantees.
     */
    private var maximumLayerSize = 2048

    /** The largest radius in pixels. */
    const val MAXIMUM_RADIUS = 150.0
  }
}

internal data class BackdropParameters(val axis: BlurAxis, val start: Float, val end: Float, val width: Int, val height: Int) {
  val maximumRadius: Float get() = maxOf(start, end)
  val isUniform: Boolean get() = start == end
}

/** The factor by which the `RenderEffect` path reduces the backdrop before blurring it. */
internal fun backdropDownscale(radius: Float): Float = when {
  radius >= 36f -> 4f
  radius >= 12f -> 2f
  else -> 1f
}

/**
 * The Gaussian sigma, in pixels, that a radius produces. `RenderEffect` passes the radius to Skia as
 * sigma = radius / sqrt(3) + 0.5 at the reduced size it renders at. The layer and CPU paths use the same
 * sigma so that one radius looks alike on every path.
 */
internal fun backdropSigma(radius: Float, downscale: Float): Float = if (radius <= 0f) 0f else 0.57735f * radius + 0.5f * downscale

internal fun backdropTransform(source: BlurTargetGroup, blur: View, result: Matrix, inverse: Matrix): Boolean {
  if (!blur.matrix.invert(inverse)) return false
  result.setTranslate((source.left - blur.left).toFloat(), (source.top - blur.top).toFloat())
  result.preConcat(source.matrix)
  result.postConcat(inverse)
  return true
}

@RequiresApi(31)
private class EffectBackdropRenderer {
  private val node = RenderNode("Nitro blurred backdrop")
  private val sourceToBlur = Matrix()
  private val nextTransform = Matrix()
  private val inverse = Matrix()
  private var sourceAlpha = 0f
  private var sourceRevision = 0
  private var underlay = 0
  private val underlayPaint = Paint()
  private val nodeBounds = RectF()
  private val sourceRect = RectF()
  private val alignedSource = RectF()
  private val recordedSource = RectF()
  private val sampledSource = RectF()
  private val alignX = PixelAlignment()
  private val alignY = PixelAlignment()
  private var lastSource: RenderNode? = null
  private var parameters: BackdropParameters? = null
  private var needsRecording = true

  fun updateSource(source: BlurTargetGroup?, blur: View): Boolean {
    if (source == null) {
      val hadSource = lastSource != null
      lastSource = null
      if (hadSource) node.discardDisplayList()
      return hadSource
    }
    val alpha = source.alpha
    if (!backdropTransform(source, blur, nextTransform, inverse)) return updateSource(null, blur)
    val sourceNode = source.sourceNode
    val changed = sourceRevision != source.drawingRevision
    sourceRevision = source.drawingRevision
    // Android 12 keeps a node's filtered image until its RenderEffect changes, even when the content under the
    // effect changed, so the blur would keep showing the first frame. A new effect object filters again.
    // TODO: Remove once minSdk is 32. Android 12L re-filters when the layer changes:
    // https://android.googlesource.com/platform/frameworks/base/+/f49068f09485c1d50d7398242c1caf08b6a4978f
    // (issue 199242895).
    if (changed && Build.VERSION.SDK_INT == 31) parameters = null
    val nextUnderlay = source.underlayColor
    if (lastSource === sourceNode && sourceAlpha == alpha && sourceToBlur == nextTransform && underlay == nextUnderlay) return changed
    lastSource = sourceNode
    sourceAlpha = alpha
    underlay = nextUnderlay
    sourceToBlur.set(nextTransform)
    needsRecording = true
    return true
  }

  fun draw(canvas: Canvas, target: BlurTargetGroup, next: BackdropParameters) {
    val source = target.sourceNode
    if (lastSource !== source || !source.hasDisplayList()) return

    val ratio = backdropDownscale(next.maximumRadius)
    val padding = ceil(maxOf(next.maximumRadius * 2f, 3f * backdropSigma(next.maximumRadius, ratio)) / ratio).toInt()
    val width = ceil(next.width / ratio).toInt()
    val height = ceil(next.height / ratio).toInt()
    // The source's area in the node, which covers the blur view and the blur's reach at the reduced size.
    sourceRect.set(0f, 0f, target.width.toFloat(), target.height.toFloat())
    sourceToBlur.mapRect(sourceRect)
    sourceRect.set(sourceRect.left / ratio + padding, sourceRect.top / ratio + padding, sourceRect.right / ratio + padding, sourceRect.bottom / ratio + padding)
    // A node pixel that the source covers only in part would mix the colour under the source into its edge, which the
    // blur then repeats. Where the source ends inside the node, the node's pixels therefore end with it.
    val extentX = (width + padding * 2).toFloat()
    val extentY = (height + padding * 2).toFloat()
    alignX.fit(sourceRect.left, sourceRect.right, extentX)
    alignY.fit(sourceRect.top, sourceRect.bottom, extentY)
    alignedSource.set(alignX.map(sourceRect.left), alignY.map(sourceRect.top), alignX.map(sourceRect.right), alignY.map(sourceRect.bottom))
    if (alignedSource != recordedSource) needsRecording = true
    // A progressive blur samples only within the source, so its effect changes when the source moves.
    if (parameters != next || !next.isUniform && sampledSource != alignedSource) {
      sampledSource.set(alignedSource)
      node.setRenderEffect(createBackdropEffect(next.axis, next.start, next.end, ratio, padding, width, height, sampledSource))
      parameters = next
      needsRecording = true
    }

    if (needsRecording || !node.hasDisplayList()) {
      // A uniform blur repeats the edge of its input. Ending the input where the source ends extends the source's
      // edge pixels, where a larger input would fade into the transparent area beyond the source.
      nodeBounds.set(0f, 0f, extentX, extentY)
      if (next.isUniform && !nodeBounds.intersect(alignedSource)) nodeBounds.setEmpty()
      recordedSource.set(alignedSource)
      val left = floor(nodeBounds.left).toInt()
      val top = floor(nodeBounds.top).toInt()
      node.setPosition(left, top, ceil(nodeBounds.right).toInt(), ceil(nodeBounds.bottom).toInt())
      val recording = node.beginRecording()
      try {
        // The effect blurs the source over the colour under it on screen, see BackdropUnderlay. A uniform input ends
        // where the source does.
        if (underlay != 0 && next.isUniform) recording.drawColor(underlay)
        recording.translate(alignX.offset - left, alignY.offset - top)
        recording.scale(alignX.scale, alignY.scale)
        recording.translate(padding.toFloat(), padding.toFloat())
        recording.scale(1f / ratio, 1f / ratio)
        recording.concat(sourceToBlur)
        if (underlay != 0 && !next.isUniform) {
          underlayPaint.color = underlay
          recording.drawRect(0f, 0f, target.width.toFloat(), target.height.toFloat(), underlayPaint)
        }
        val opacityLayer = if (sourceAlpha < 1f) {
          recording.saveLayerAlpha(0f, 0f, target.width.toFloat(), target.height.toFloat(), (sourceAlpha * 255).toInt())
        } else 0
        recording.drawRenderNode(source)
        if (opacityLayer != 0) recording.restoreToCount(opacityLayer)
      } finally {
        node.endRecording()
      }
      needsRecording = false
    }

    val save = canvas.save()
    canvas.scale(ratio, ratio)
    canvas.translate(-padding.toFloat(), -padding.toFloat())
    canvas.scale(1f / alignX.scale, 1f / alignY.scale)
    canvas.translate(-alignX.offset, -alignY.offset)
    canvas.drawRenderNode(node)
    canvas.restoreToCount(save)
  }
}

/**
 * Maps one axis of the blur node, `x * scale + offset`, so that the source's edges inside the node fall on whole
 * pixels. One edge only moves, by at most half a pixel; with both edges inside, the node also scales by less than
 * half a pixel over the source's extent. The blur view draws the node back through the inverse, so the content stays
 * where it is.
 */
private class PixelAlignment {
  var scale = 1f
    private set
  var offset = 0f
    private set

  fun fit(start: Float, end: Float, extent: Float) {
    scale = 1f
    offset = 0f
    val startInside = start > 0f
    val endInside = end < extent
    if (startInside && endInside) {
      val first = round(start)
      val last = first + max(1f, round(end - start))
      scale = (last - first) / (end - start)
      offset = first - start * scale
    } else if (startInside) {
      offset = round(start) - start
    } else if (endInside) {
      offset = round(end) - end
    }
  }

  fun map(value: Float) = value * scale + offset
}
