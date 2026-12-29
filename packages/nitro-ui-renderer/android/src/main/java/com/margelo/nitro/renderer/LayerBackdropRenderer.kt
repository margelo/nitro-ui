package com.margelo.nitro.renderer

import android.content.Context
import android.graphics.Canvas
import android.graphics.LinearGradient
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.graphics.RectF
import android.graphics.Shader
import android.os.Build
import android.view.View
import android.view.ViewGroup
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sqrt

/**
 * Blurs the backdrop with HWUI hardware layers only, for Android versions without `RenderEffect` and for
 * progressive blur before `RuntimeShader`.
 *
 * A capture layer replays the source's existing RenderNode at a reduced size. A chain of nested hardware
 * layers then filters it: every layer composites the previous one exactly once with bilinear filtering,
 * shifted by a fraction of a texel or at half or double size. Halving is a 2 x 2 box and a half-texel shift
 * a two-tap box, so the chain is a blur pyramid. The RenderThread renders it within the window's own frame,
 * so the blur cannot trail the content, and the UI thread only re-records one `drawRenderNode` op when the
 * source changes.
 *
 * The chain lives in the overlay of its host, the blur view itself or, when several blur views share it, their
 * parent ([SharedBackdrop]), inside a holder that draws nothing. It is attached and receives display-list updates
 * without becoming one of the host's children, and each blur view draws the last layer by reference before its
 * own content.
 *
 * Every layer references the layer before it once. HWUI walks a node again for every reference, so two
 * references per level would double the walk at each level.
 */
internal class LayerBackdropRenderer(private val host: ViewGroup) {
  enum class Result { UNCHANGED, CHANGED, TOO_LARGE }

  private val holder = LayerHolder(host.context)
  private var chain: LayerChain? = null
  private val sourceBounds = RectF()
  private val sourceMatrix = Matrix()
  private var sourceAlpha = 1f
  private var sourceLeft = 0
  private var sourceTop = 0
  private var sourceRevision = 0
  private var sourceUnderlay = 0

  /** How many blur views draw this chain. See [SharedBackdrop]. */
  var drawers = 1

  /**
   * Brings the chain up to date for the next frame. It covers the area from (`areaX`, `areaY`) of `width` by
   * `height` pixels in the source's parent, plus the blur's reach.
   */
  fun update(
    source: BlurTargetGroup,
    areaX: Float,
    areaY: Float,
    width: Int,
    height: Int,
    parameters: BackdropParameters,
    maximumLayerSize: Int,
    targets: List<BlurTarget>? = null,
  ): Result {
    val downscale = backdropDownscale(parameters.maximumRadius)
    val startSigma = backdropSigma(parameters.start, downscale)
    val endSigma = backdropSigma(parameters.end, downscale)
    val sigma = max(startSigma, endSigma)
    val padding = ceil(sigma * 3f)
    sourceBounds.set(0f, 0f, source.width.toFloat(), source.height.toFloat())
    source.matrix.mapRect(sourceBounds)
    sourceBounds.offset(source.left - areaX, source.top - areaY)

    // Half-size capture with a prefilter measured best from a sigma of about 6 px. Smaller blurs need every pixel.
    var scale = if (sigma >= 6f) 0.5f else 1f
    var plan: LayerPlan
    var horizontal: LayerAxis?
    var vertical: LayerAxis?
    // Android 8 reads texels that nothing drew past a layer's top and right edges. There the capture reaches past the
    // source's edges by the blur's reach and fills that margin itself, see [CaptureLayer].
    // TODO: Remove the margins once minSdk is 28. Android 8 rounds layer textures up to 64 pixels (computeIdealDimension):
    // https://android.googlesource.com/platform/frameworks/base/+/refs/tags/android-8.1.0_r1/libs/hwui/renderstate/OffscreenBufferPool.cpp
    val margins = Build.VERSION.SDK_INT < 28
    while (true) {
      plan = LayerPlan.create(startSigma, endSigma, scale)
      horizontal = LayerAxis.fit(width, sourceBounds.left, sourceBounds.right, padding, scale, plan.multiple, beyondEnd = margins)
      vertical = LayerAxis.fit(height, sourceBounds.top, sourceBounds.bottom, padding, scale, plan.multiple, beyondStart = margins)
      if (horizontal == null || vertical == null) return if (release()) Result.CHANGED else Result.UNCHANGED
      if (horizontal.texels <= maximumLayerSize && vertical.texels <= maximumLayerSize) break
      // Give up resolution before giving up the GPU, while the blur still spans a few texels.
      scale /= 2f
      if (sigma * scale < 1.5f) return Result.TOO_LARGE
    }

    var changed = false
    var current = chain
    val key = LayerChain.Key(plan, horizontal.texels, vertical.texels, parameters.axis)
    if (current == null || current.key != key) {
      current = LayerChain.build(host.context, key, source)
      current.capture.underlay = source.underlayColor
      if (holder.parent == null) host.overlay.add(holder)
      holder.show(current.top)
      chain = current
      changed = true
    }
    if (current.place(source, areaX, areaY, areaY + sourceBounds.top, areaX + sourceBounds.right, horizontal, vertical, width, height, parameters.axis, startSigma, endSigma, targets == null)) changed = true
    if (targets != null) current.placeTargets(targets, areaX, areaY, horizontal, vertical)

    // Before Android 12, HWUI damages a layer only the first time it meets a changed node in a frame, and the
    // window meets the source first. Re-recording the capture, a single drawRenderNode op, damages the chain.
    val matrix = source.matrix
    val underlay = source.underlayColor
    if (source.drawingRevision != sourceRevision || source.alpha != sourceAlpha || source.left != sourceLeft || source.top != sourceTop ||
        matrix != sourceMatrix || underlay != sourceUnderlay) {
      sourceRevision = source.drawingRevision
      sourceAlpha = source.alpha
      sourceUnderlay = underlay
      current.capture.underlay = underlay
      sourceLeft = source.left
      sourceTop = source.top
      sourceMatrix.set(matrix)
      current.capture.invalidate()
      current.redrawMagnified()
      // Android 8 does not bring the overlay's display lists up to date when they change. Re-recording the
      // blur view draws the chain through drawChild, which does.
      // TODO: Remove once minSdk is 28. Android 8 does not sync the display lists of an overlay's views on their own:
      // https://android.googlesource.com/platform/frameworks/base/+/refs/tags/android-8.1.0_r1/core/java/android/view/ViewOverlay.java
      if (Build.VERSION.SDK_INT < 28) changed = true
      // Before Android 12 only the first blur view that meets a shared chain in a frame is damaged. All of them
      // re-record, so that the others' areas are drawn again too.
      if (drawers > 1 && Build.VERSION.SDK_INT < 31) changed = true
    }
    return if (changed) Result.CHANGED else Result.UNCHANGED
  }

  /**
   * Draws the blurred backdrop through [drawChild] in a view whose origin is (`-offsetX`, `-offsetY`) from the
   * area's origin.
   */
  fun draw(canvas: Canvas, offsetX: Float, offsetY: Float, drawChild: (View) -> Unit) {
    val current = chain ?: return
    val save = canvas.save()
    canvas.translate(current.topX + offsetX, current.topY + offsetY)
    drawChild(current.top)
    canvas.restoreToCount(save)
  }

  /** Removes the chain. Returns whether one was shown. */
  fun release(): Boolean {
    val current = chain ?: return false
    chain = null
    holder.show(null)
    if (holder.parent != null) host.overlay.remove(holder)
    current.capture.source = null
    return true
  }
}

/** One axis of the captured area, in pixels from the origin of the area it covers. */
internal class LayerAxis(val origin: Float, val span: Float, val texels: Int) {
  /** Pixels per capture texel. */
  val texel: Float get() = span / texels

  companion object {
    /**
     * Covers the area's extent plus [padding] with a whole number of [multiple] texels, within the
     * source where possible. Layer edges repeat their last texel, which extends the source's edge in place
     * of fading into transparent texels. With [beyondStart] or [beyondEnd] the texels reach past that edge of
     * the source as they do inside it, for a capture that fills that margin itself.
     */
    fun fit(
      extent: Int,
      sourceStart: Float,
      sourceEnd: Float,
      padding: Float,
      scale: Float,
      multiple: Int,
      beyondStart: Boolean = false,
      beyondEnd: Boolean = false,
    ): LayerAxis? {
      if (min(extent + padding, sourceEnd) - max(-padding, sourceStart) < 1f) return null
      val low = if (beyondStart) Float.NEGATIVE_INFINITY else sourceStart
      val high = if (beyondEnd) Float.POSITIVE_INFINITY else sourceEnd
      val start = max(-padding, low)
      val end = min(extent + padding, high)
      val texels = (ceil((end - start) * scale).toInt() + multiple) / multiple * multiple
      val span = texels / scale
      if (span <= high - low) {
        // Spread the texels left over from rounding around the area, but keep them inside the source.
        val origin = (start - (span - (end - start)) / 2f).coerceIn(low, high - span)
        return LayerAxis(origin, span, texels)
      }
      // The source is narrower than the texels. Stretch them over it so the layer ends where the source does.
      return LayerAxis(sourceStart, sourceEnd - sourceStart, texels)
    }
  }
}

/**
 * The filter chain for one sigma, in capture texels. Variances add up: halving adds a 2 x 2 box (0.25 of the
 * finer texel squared), a half-texel prefilter another 0.25, doubling back a tent (0.1875 of the coarser texel
 * squared), and a shift of a texels the filter [1 - a, a] with variance a(1 - a).
 */
internal data class LayerPlan(
  val scale: Float,
  /** Half-texel prefilter passes before each halving. */
  val prefilter: Int,
  val levels: Int,
  /** Doublings back up for a uniform blur. A progressive blur always doubles back to the capture size. */
  val ups: Int,
  /** Fractional shifts at the coarsest level, alternating in direction. */
  val passes: Int,
  val shift: Float,
  /**
   * Progressive only: the sigma in pixels, once shown in the window, of the image each level lays under the
   * coarser ones: the prefiltered image of every level but the coarsest, and the coarsest level unfiltered.
   */
  val levelSigmas: List<Float>?,
) {
  val multiple: Int get() = 1 shl levels

  companion object {
    private const val MAXIMUM_LEVELS = 10
    /** The least variance, in coarse texels, left to the shifts of a uniform blur, so the coarse level stays smooth. */
    private const val MINIMUM_COARSE_VARIANCE = 0.5f
    /** A uniform blur doubles back until its top texel is at most sigma divided by this. */
    private const val TOP_SHARPNESS = 2.5f

    fun create(startSigma: Float, endSigma: Float, scale: Float): LayerPlan {
      val sigma = max(startSigma, endSigma)
      val target = (sigma * scale).pow(2)
      return if (startSigma == endSigma) uniform(target, sigma, scale) else progressive(target, scale)
    }

    /** Variance of the final bilinear magnification of `texel` capture texels into window pixels. */
    private fun magnifyVariance(texel: Float, scale: Float): Float {
      val magnification = texel / scale
      return if (magnification > 1f) (1f + 0.5f / (magnification * magnification)) / 6f * texel * texel else 0f
    }

    private fun uniform(target: Float, sigma: Float, scale: Float): LayerPlan {
      val prefilter = 1
      val down = 0.25f * prefilter + 0.25f
      // Stop doubling once the blur spans a few texels: the window draw magnifies the rest in one bilinear step
      // without visible facets, and every layer costs a pass.
      val largestTopTexel = max(1f, sigma * scale / TOP_SHARPNESS)
      fun upsCount(levels: Int): Int {
        var texel = 2f.pow(levels)
        var ups = 0
        while (ups < levels && texel > largestTopTexel) {
          texel /= 2f
          ups++
        }
        return ups
      }
      fun fixedVariance(levels: Int): Float {
        var variance = 0f
        var texel = 1f
        repeat(levels) {
          variance += down * texel * texel
          texel *= 2f
        }
        repeat(upsCount(levels)) {
          variance += 0.1875f * texel * texel
          texel /= 2f
        }
        return variance + magnifyVariance(texel, scale)
      }
      var levels = 0
      while (levels < MAXIMUM_LEVELS && fixedVariance(levels + 1) + MINIMUM_COARSE_VARIANCE * 4f.pow(levels + 1) <= target) levels++
      val remainder = max(0f, (target - fixedVariance(levels)) / 4f.pow(levels))
      val passes = min(16, ceil(remainder / 0.2499f - 0.001f).toInt())
      return LayerPlan(scale, prefilter, levels, upsCount(levels), passes, shiftFor(remainder, passes), null)
    }

    private fun progressive(target: Float, scale: Float): LayerPlan {
      // Two opposite half-texel prefilters make the binomial [1 3 3 1] / 8 decimation, which aliases far less
      // than a single one and keeps every level centered on the same grid.
      val prefilter = 2
      val down = 0.25f * prefilter + 0.25f
      // Every level is shown after doubling back to the capture size: repeated tents stay smooth where one
      // large bilinear magnification would show the coarse texels as blocks.
      fun shownVariance(level: Int): Float {
        var variance = magnifyVariance(1f, scale)
        for (step in 1..level) variance += (down + 0.1875f * 4f) * 4f.pow(step - 1)
        return variance
      }
      var levels = 0
      while (levels < MAXIMUM_LEVELS && shownVariance(levels + 1) <= target) levels++
      val remainder = max(0f, (target - shownVariance(levels)) / 4f.pow(levels))
      // Pairs of opposite shifts leave the coarse grid where it was, registered with the other levels.
      var passes = min(16, ceil(remainder / 0.2499f - 0.001f).toInt())
      if (remainder < 0.02f && levels > 0) passes = 0
      if (passes % 2 == 1) passes++
      // Below the coarsest level, mix each level's prefiltered image: at about 0.8 of its own texel it is twice
      // as smooth as the decimated one, so its texels do not show, and neighboring levels stay about 2 x apart.
      val sigmas = List(levels + 1) { level ->
        val prefiltered = if (level < levels) 0.25f * prefilter * 4f.pow(level) else 0f
        sqrt(shownVariance(level) + prefiltered) / scale
      }
      return LayerPlan(scale, prefilter, levels, levels, passes, shiftFor(remainder, passes), sigmas)
    }

    private fun shiftFor(remainder: Float, passes: Int): Float {
      if (passes == 0) return 0f
      return (1f - sqrt(max(0f, 1f - 4f * min(0.2499f, remainder / passes)))) / 2f
    }
  }
}

/** The views of one filter chain and where they sit. */
private class LayerChain(
  val key: Key,
  val capture: CaptureLayer,
  val top: ChainLayer,
  /** Offset of the top layer's grid from the capture origin, in capture texels. */
  private val origin: Float,
  /** Size of a top texel in capture texels. */
  private val topTexel: Float,
  /** How much the same-size passes enlarged the image in all: each one draws at [UNIT] or its inverse around the layer's origin. */
  private val drift: Float,
  private val masks: List<Mask>,
  /** The layers that draw their child enlarged: the doublings of a uniform chain and the mixes of a progressive one. */
  private val magnified: List<ChainLayer>,
) {
  data class Key(val plan: LayerPlan, val width: Int, val height: Int, val axis: BlurAxis)

  /** A progressive layer whose alpha rises from 0 where the wanted sigma is `from` to 1 where it is `to`. */
  class Mask(val layer: ChainLayer, val from: Float, val to: Float, val texel: Float)

  var topX = 0f
    private set
  var topY = 0f
    private set

  /**
   * Records the enlarging layers again when the source changed, so that HWUI draws them again whole. On Android 9 it
   * hands a layer's damage to the parent as the rectangle mapped through the child's transform, fractional shifts
   * included, while it draws the child again out to whole texels. Every doubling then doubles the part that falls
   * short, and the first or last texels of the last layers kept an earlier frame: next to the source's edge, the
   * blur showed content from before the change.
   */
  fun redrawMagnified() {
    for (layer in magnified) layer.invalidate()
  }

  /**
   * Moves the chain over the source, whose top and right edges are at `sourceTop` and `sourceRight` in its parent.
   * Returns whether the blur view must draw again.
   */
  fun place(
    source: BlurTargetGroup,
    areaX: Float,
    areaY: Float,
    sourceTop: Float,
    sourceRight: Float,
    horizontal: LayerAxis,
    vertical: LayerAxis,
    width: Int,
    height: Int,
    axis: BlurAxis,
    startSigma: Float,
    endSigma: Float,
    gradientMasks: Boolean = true,
  ): Boolean {
    // Android 8 brings the overlay's display lists up to date only when the blur view draws again, so a capture that
    // moved with the blur view would keep its old origin.
    // TODO: Remove the API check below once minSdk is 28, for the overlay defect described in update().
    val captureMoved = capture.update(
      source,
      areaX + horizontal.origin,
      areaY + vertical.origin,
      1f / horizontal.texel,
      1f / vertical.texel,
      sourceTop,
      sourceRight,
    )
    val nextX = horizontal.origin + origin * horizontal.texel
    val nextY = vertical.origin + origin * vertical.texel
    val scaleX = topTexel * horizontal.texel / drift
    val scaleY = topTexel * vertical.texel / drift
    val changed = nextX != topX || nextY != topY || scaleX != top.scaleX || scaleY != top.scaleY ||
      captureMoved && Build.VERSION.SDK_INT < 28
    topX = nextX
    topY = nextY
    top.scaleX = scaleX
    top.scaleY = scaleY
    if (masks.isNotEmpty() && gradientMasks) {
      val alongY = axis == BlurAxis.VERTICAL
      val axis = if (alongY) vertical else horizontal
      val extent = if (alongY) height else width
      val gridOrigin = axis.origin + origin * axis.texel
      for (mask in masks) {
        // Texel coordinate in the masked layer where the wanted sigma equals `value`.
        fun position(value: Float) = (extent * (value - startSigma) / (endSigma - startSigma) - gridOrigin) / (mask.texel * axis.texel)
        val first = position(mask.from)
        var second = position(mask.to)
        if (abs(second - first) < 0.01f) second = first + 0.01f
        mask.layer.setMask(alongY, first, second)
      }
    }
    return changed
  }

  /**
   * Gives each mask the shapes of `targets`: the alpha that each target's own sigma, or sigma gradient, sets for that
   * level, over the target's area. The levels of the chain then show every target at its own strength.
   */
  fun placeTargets(targets: List<BlurTarget>, areaX: Float, areaY: Float, horizontal: LayerAxis, vertical: LayerAxis) {
    val originX = areaX + horizontal.origin + origin * horizontal.texel
    val originY = areaY + vertical.origin + origin * vertical.texel
    for (mask in masks) {
      val texelX = mask.texel * horizontal.texel
      val texelY = mask.texel * vertical.texel
      val shapes = mask.layer.maskShapes(targets.size)
      for ((index, target) in targets.withIndex()) {
        // Three texels around the area, or on a side that faces another target half the way to it, so that the
        // magnification of the coarser levels at the area's edge reads this target's alpha and not a neighbor's, nor the
        // full alpha that the layer keeps outside every shape.
        val shape = shapes[index]
        shape.rect.set(
          (target.area.left - min(MASK_REACH * texelX, target.margins.left) - originX) / texelX,
          (target.area.top - min(MASK_REACH * texelY, target.margins.top) - originY) / texelY,
          (target.area.right + min(MASK_REACH * texelX, target.margins.right) - originX) / texelX,
          (target.area.bottom + min(MASK_REACH * texelY, target.margins.bottom) - originY) / texelY,
        )
        if (target.startSigma == target.endSigma) {
          shape.setAlpha(((target.startSigma - mask.from) / max(mask.to - mask.from, 0.01f)).coerceIn(0f, 1f))
        } else {
          // Texel coordinate in the masked layer where the target's sigma equals `value`.
          val alongY = target.axis == BlurAxis.VERTICAL
          val start = if (alongY) target.area.top else target.area.left
          val extent = if (alongY) target.area.height() else target.area.width()
          val gridOrigin = if (alongY) originY else originX
          val texel = if (alongY) texelY else texelX
          fun position(value: Float) = (start + extent * (value - target.startSigma) / (target.endSigma - target.startSigma) - gridOrigin) / texel
          val first = position(mask.from)
          var second = position(mask.to)
          if (abs(second - first) < 0.01f) second = first + 0.01f
          shape.setGradient(alongY, first, second)
        }
      }
      mask.layer.setMaskShapes(targets.size)
    }
  }

  companion object {
    fun build(context: Context, key: Key, source: BlurTargetGroup): LayerChain {
      val plan = key.plan
      val capture = CaptureLayer(context, key.width, key.height)
      capture.source = source
      var chain: ChainLayer = capture
      var texel = 1f
      var origin = 0f
      var drift = 1f
      // The image each level contributes to a progressive mix, and its grid offset in capture texels.
      val levelOutput = ArrayList<ChainLayer>()
      val levelOrigin = ArrayList<Float>()
      // Moves the child up and left by `amount` texels: output texel i reads child texel i + amount.
      fun shifted(amount: Float) {
        val layer = FilterLayer(context, chain, chain.fixedWidth, chain.fixedHeight, 1f, amount)
        drift *= layer.childScale
        chain = layer
        origin += amount * texel
      }
      val route = if (plan.levelSigmas == null) UniformRoute.of(plan) else null
      for (level in 1..plan.levels) {
        if (route != null) {
          shifted(route.prefilters[level - 1] * HALF)
        } else {
          shifted(HALF)
          shifted(-HALF)
        }
        levelOutput += chain
        levelOrigin += origin
        val pairing = (route?.pairings?.get(level - 1) ?: 0) * 2f * HALF
        chain = FilterLayer(context, chain, chain.fixedWidth / 2, chain.fixedHeight / 2, 0.5f, pairing)
        origin += pairing * texel
        texel *= 2f
      }
      levelOutput += chain
      levelOrigin += origin
      if (route != null) {
        // The top layer must start where the capture does. Where the captured area ends at the source's edge,
        // an offset grid would leave a strip of the area without blur.
        val (even, odd) = route.passAmplitudes(-origin / texel)
        for (pass in 0 until plan.passes) shifted(if (pass % 2 == 0) even else odd)
      } else {
        // Pairs of opposite shifts leave the coarse grid where it was, registered with the other levels.
        for (pass in 0 until plan.passes) shifted(if (pass % 2 == 0) plan.shift else -plan.shift)
      }

      val masks = ArrayList<Mask>()
      val magnified = ArrayList<ChainLayer>()
      val sigmas = plan.levelSigmas
      if (sigmas == null) {
        repeat(plan.ups) {
          texel /= 2f
          chain = FilterLayer(context, chain, chain.fixedWidth * 2, chain.fixedHeight * 2, 2f, 0f)
          magnified += chain
        }
      } else {
        // Mix the levels on the way back up. Each mix lays a level's own image under the coarser result,
        // whose alpha carries the gradient, so each position shows the two levels around its wanted sigma.
        fun below(level: Int) = if (level > 0) sigmas[level - 1] else 0f
        val levels = plan.levels
        if (plan.passes > 0) {
          masks += Mask(chain, sigmas[levels], maxOf(sigmas[levels], reachedSigma(plan, sigmas)), texel)
          chain = MixLayer(context, chain, levelOutput[levels], 1f, (origin - levelOrigin[levels]) / texel)
          magnified += chain
          drift *= UNIT
        }
        masks += Mask(chain, below(levels), sigmas[levels], texel)
        for (level in levels - 1 downTo 0) {
          texel /= 2f
          chain = MixLayer(context, chain, levelOutput[level], 2f, (origin - levelOrigin[level]) / texel)
          magnified += chain
          masks += Mask(chain, below(level), sigmas[level], texel)
        }
      }
      val top = chain
      top.pivotX = 0f
      top.pivotY = 0f
      return LayerChain(key, capture, top, origin, texel, drift, masks, magnified)
    }

    /** The sigma, in pixels, that the whole progressive chain reaches at its coarsest level. */
    private fun reachedSigma(plan: LayerPlan, sigmas: List<Float>): Float {
      var variance = sigmas.last().pow(2) * plan.scale * plan.scale
      variance += plan.passes * plan.shift * (1f - plan.shift) * 4f.pow(plan.levels)
      return sqrt(variance) / plan.scale
    }
  }
}

/**
 * The directions of a uniform chain, chosen so that its top layer's grid starts where the capture does. A
 * half-texel prefilter filters alike in either direction, and a halving can pair each texel with the one before
 * it or the one after it. Both choices only move the grid. The levels end an odd number of half texels off,
 * and the coarse passes take the grid back with slightly different amplitudes up and down.
 */
private class UniformRoute(
  private val plan: LayerPlan,
  /** Direction of each level's prefilter, 1 or -1. */
  val prefilters: IntArray,
  /** Each level's pairing in whole finer texels, -1, 0 or 1. */
  val pairings: IntArray,
) {
  /**
   * Amplitudes of the even passes (up and left) and the odd passes (down and right) that move the grid by `sum`
   * coarse texels in all, at the variance of the plan's passes. Where the passes cannot reach both, they keep
   * the sum and give up a little variance.
   */
  fun passAmplitudes(sum: Float): Pair<Float, Float> {
    val up = (plan.passes + 1) / 2
    val down = plan.passes / 2
    // A single pass cannot cancel anything. It is only planned at full size for a sigma of about half a pixel,
    // where it moves the grid by less than half a pixel.
    if (down == 0) return Pair(plan.shift, 0f)
    val variance = plan.passes * plan.shift * (1f - plan.shift)
    // With amplitudes a up and b down: up * a - down * b = sum and up * a(1 - a) + down * b(1 - b) = variance.
    // The smaller root keeps both amplitudes below the vertex at about half a texel.
    val qa = up.toFloat() * (up + down)
    val qb = -2f * up * (down + sum)
    val qc = down * sum + sum * sum + variance * down
    val discriminant = qb * qb - 4f * qa * qc
    var a = if (discriminant >= 0f) (-qb - sqrt(discriminant)) / (2f * qa) else -qb / (2f * qa)
    var b = (up * a - sum) / down
    if (b > HALF) {
      b = HALF
      a = (sum + down * b) / up
    }
    if (a > HALF) {
      a = HALF
      b = (up * a - sum) / down
    }
    return Pair(a.coerceIn(-HALF, HALF), -b.coerceIn(-HALF, HALF))
  }

  companion object {
    fun of(plan: LayerPlan): UniformRoute {
      val levels = plan.levels
      val up = (plan.passes + 1) / 2
      val down = plan.passes / 2
      // Shifts up and left draw at UNIT and shifts down and right at its inverse. Balance them, so that the last
      // layer stays as large as the captured area.
      var balance = up - down
      val prefilters = IntArray(levels) {
        val direction = if (balance > 0) -1 else 1
        balance += direction
        direction
      }
      val pairings = IntArray(levels)
      if (levels == 0) return UniformRoute(plan, prefilters, pairings)
      // In half texels: the offset of the prefilters, and the one that the passes cancel at equal amplitudes.
      var prefiltered = 0
      for (level in 0 until levels) prefiltered += prefilters[level] shl level
      val natural = -(up - down) * plan.shift * (1 shl levels) / HALF
      val nearestOdd = 2 * floor(natural / 2f).toInt() + 1
      // Pair the rest from the coarsest level down.
      var rest = (nearestOdd - prefiltered) / 2
      for (level in levels - 1 downTo 0) {
        val texels = 1 shl level
        val pairing = floor(rest.toFloat() / texels + 0.5f).toInt().coerceIn(-1, 1)
        pairings[level] = pairing
        rest -= pairing * texels
      }
      return UniformRoute(plan, prefilters, pairings)
    }
  }
}

/**
 * Half a texel, less a margin. A shift down or right moves the layer's top or left edge in by this much. At
 * 0.4995 the first row of such a layer came out transparent on the Android 9 and 12 emulators and on a Redmi
 * Note 5 (Adreno 509), while its first column stayed covered, and the blur spread that row into a fade along
 * the top of the area. At 0.49 the row is covered.
 */
private const val HALF = 0.49f

/**
 * Scale used where a layer is drawn at its own size. Android 8 snaps a layer to whole pixels and samples it
 * with GL_NEAREST when its transform is a pure translation (GlopBuilder::setModelViewOffsetRectSnap), which
 * would turn a half-texel shift into no filter at all. Any scale other than exactly 1 keeps bilinear
 * sampling. A shift up and left draws at this factor, so that the layer's far edge stays covered, and a shift
 * down and right at its inverse. Both scale around the layer's origin. The chain undoes what is left where it
 * draws its last layer, so that a large chain stays registered with the content.
 */
// TODO: Draw at exactly 1 once minSdk is 28. Android 8 samples a translated layer with GL_NEAREST
// (setModelViewOffsetRectSnap): https://android.googlesource.com/platform/frameworks/base/+/refs/tags/android-8.1.0_r1/libs/hwui/GlopBuilder.cpp
private const val UNIT = 1f + 1f / 8192f

/**
 * How much the margins of an Android 8 capture compress the mirrored source: a margin texel shows the source this
 * many times closer to the edge than it is itself. That comes close to repeating the edge texel, as the other edges
 * and the other paths do, while the margin draws text and paths at most this many times their size. Stretching the
 * last texel over the whole margin drew text too large for HWUI's glyph cache, which dropped it and logged an error
 * every frame.
 */
private const val MARGIN_COMPRESSION = 4f

/** Hosts the chain in an overlay. It draws nothing: the blur views draw the chain by reference. */
private class LayerHolder(context: Context) : ViewGroup(context) {
  init {
    importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
  }

  fun show(top: ChainLayer?) {
    removeAllViewsInLayout()
    if (top == null) return
    addViewInLayout(top, 0, LayoutParams(top.fixedWidth, top.fixedHeight), true)
    top.layout(0, 0, top.fixedWidth, top.fixedHeight)
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) = Unit

  override fun dispatchDraw(canvas: Canvas) = Unit
}

/** Leaves every pixel it is drawn over as it was. See [ChainLayer.coverLastTexels]. */
private val keepPaint = Paint().apply {
  color = 0xff000000.toInt()
  xfermode = PorterDuffXfermode(PorterDuff.Mode.DST_IN)
}

private abstract class ChainLayer(context: Context, val fixedWidth: Int, val fixedHeight: Int) : ViewGroup(context) {
  private var mask: Paint? = null
  private var maskVertical = true
  private var maskStart = 0f
  private var maskEnd = 0f

  init {
    setLayerType(View.LAYER_TYPE_HARDWARE, null)
  }

  /** Multiplies this layer's alpha by a gradient from 0 at `start` to 1 at `end`, in texels along one axis. */
  fun setMask(vertical: Boolean, start: Float, end: Float) {
    if (mask != null && maskVertical == vertical && maskStart == start && maskEnd == end) return
    shapeCount = -1
    maskVertical = vertical
    maskStart = start
    maskEnd = end
    val gradient = if (vertical) {
      LinearGradient(0f, start, 0f, end, 0x00000000, 0xff000000.toInt(), Shader.TileMode.CLAMP)
    } else {
      LinearGradient(start, 0f, end, 0f, 0x00000000, 0xff000000.toInt(), Shader.TileMode.CLAMP)
    }
    mask = Paint().apply {
      shader = gradient
      xfermode = PorterDuffXfermode(PorterDuff.Mode.DST_IN)
    }
    invalidate()
  }

  /**
   * Android 8 composites a layer only over the pixels that its drawing covered, rounded down to whole pixels
   * (OffscreenBuffer::dirty). A child drawn a fraction short of the far edge, as a shift up and left draws it,
   * leaves the last column and row out, and the next layer reads them as transparent. Drawing an opaque rectangle
   * with DST_IN over them changes no pixel but covers them.
   */
  // TODO: Remove once minSdk is 28. Android 8 composites a layer over the whole pixels of its dirty area (dirty):
  // https://android.googlesource.com/platform/frameworks/base/+/refs/tags/android-8.1.0_r1/libs/hwui/renderstate/OffscreenBufferPool.cpp
  protected fun coverLastTexels(canvas: Canvas) {
    if (Build.VERSION.SDK_INT >= 28) return
    canvas.drawRect(fixedWidth - 1f, 0f, fixedWidth.toFloat(), fixedHeight.toFloat(), keepPaint)
    canvas.drawRect(0f, fixedHeight - 1f, fixedWidth.toFloat(), fixedHeight.toFloat(), keepPaint)
  }

  private val shapes = ArrayList<MaskShape>()
  private var shapeCount = -1
  private val shownShapes = ArrayList<MaskShape>()

  /** At least `count` shapes to fill in for [setMaskShapes]. */
  fun maskShapes(count: Int): List<MaskShape> {
    while (shapes.size < count) shapes += MaskShape()
    return shapes
  }

  /** Masks this layer with the first `count` shapes from [maskShapes], each over its own area only. */
  fun setMaskShapes(count: Int) {
    var same = count == shapeCount
    if (same) for (index in 0 until count) if (!shapes[index].sameAs(shownShapes[index])) same = false
    if (same) return
    while (shownShapes.size < count) shownShapes += MaskShape()
    for (index in 0 until count) shownShapes[index].copyFrom(shapes[index])
    shapeCount = count
    mask = null
    invalidate()
  }

  protected fun drawMask(canvas: Canvas) {
    mask?.let { canvas.drawRect(0f, 0f, fixedWidth.toFloat(), fixedHeight.toFloat(), it) }
    for (index in 0 until shapeCount) shownShapes[index].draw(canvas)
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
    for (index in 0 until childCount) {
      val child = getChildAt(index) as ChainLayer
      child.layout(0, 0, child.fixedWidth, child.fixedHeight)
    }
  }
}

/**
 * Draws the source view's existing RenderNode into this layer without running its draw() again.
 *
 * Android 8 rounds a layer's texture up to a multiple of 64 pixels (OffscreenBuffer::computeIdealDimension). The
 * extra texels lie past the layer's top and right edges, nothing clears them, and the bilinear sampling of a shifted
 * layer reads them, which the blur spreads into a fade along those edges. On Android 8 the capture therefore
 * reaches past the source's top and right edges by the blur's reach and fills that margin with the source drawn
 * again, mirrored at the edge, so that the fade stays outside the area. See [MARGIN_COMPRESSION].
 */
private class CaptureLayer(context: Context, width: Int, height: Int) : ChainLayer(context, width, height) {
  var source: View? = null
  private var originX = 0f
  private var originY = 0f
  private var scaleX = 1f
  private var scaleY = 1f
  private var sourceTop = 0f
  private var sourceRight = 0f

  /** The opaque colour the capture starts from, see [BackdropUnderlay], or 0. Set before the capture is invalidated. */
  var underlay = 0

  init {
    clipChildren = false
  }

  /**
   * Captures the source from (`x`, `y`) in its parent's pixels at `scaleX` by `scaleY` texels per pixel. The
   * source's top and right edges are at `sourceTop` and `sourceRight`. Returns whether that moved the capture.
   */
  fun update(source: View, x: Float, y: Float, scaleX: Float, scaleY: Float, sourceTop: Float, sourceRight: Float): Boolean {
    val edgesMoved = Build.VERSION.SDK_INT < 28 && (this.sourceTop != sourceTop || this.sourceRight != sourceRight)
    if (this.source === source && originX == x && originY == y && this.scaleX == scaleX && this.scaleY == scaleY && !edgesMoved) return false
    this.source = source
    originX = x
    originY = y
    this.scaleX = scaleX
    this.scaleY = scaleY
    this.sourceTop = sourceTop
    this.sourceRight = sourceRight
    invalidate()
    return true
  }

  override fun dispatchDraw(canvas: Canvas) {
    val source = source ?: return
    // The colour fills what the source covers, and the margins that mirror its edges.
    if (underlay != 0) canvas.drawColor(underlay)
    val save = canvas.save()
    canvas.scale(scaleX, scaleY)
    canvas.translate(-originX, -originY)
    drawChild(canvas, source, drawingTime)
    // TODO: Remove once minSdk is 28, with the margins for Android 8's rounded-up layer textures, see update().
    if (Build.VERSION.SDK_INT < 28) {
      val right = originX + fixedWidth / scaleX
      val bottom = originY + fixedHeight / scaleY
      val above = sourceTop > originY
      val past = sourceRight < right
      if (above) drawMirrored(canvas, source, originX, originY, min(sourceRight, right), sourceTop, alongX = false, alongY = true)
      if (past) drawMirrored(canvas, source, sourceRight, max(sourceTop, originY), right, bottom, alongX = true, alongY = false)
      if (above && past) drawMirrored(canvas, source, sourceRight, originY, right, sourceTop, alongX = true, alongY = true)
    }
    canvas.restoreToCount(save)
    coverLastTexels(canvas)
  }

  /** Draws the source again within the given margin, mirrored at its right or top edge. */
  private fun drawMirrored(
    canvas: Canvas,
    source: View,
    left: Float,
    top: Float,
    right: Float,
    bottom: Float,
    alongX: Boolean,
    alongY: Boolean,
  ) {
    val save = canvas.save()
    canvas.clipRect(left, top, right, bottom)
    if (alongX) canvas.scale(-MARGIN_COMPRESSION, 1f, sourceRight, 0f)
    if (alongY) canvas.scale(1f, -MARGIN_COMPRESSION, 0f, sourceTop)
    drawChild(canvas, source, drawingTime)
    canvas.restoreToCount(save)
  }
}

/**
 * One filter pass. The child layer is composited once into this layer, scaled by `scale` and moved up and
 * left by `shift` child texels. Bilinear filtering turns a fractional shift into the two-tap filter
 * [1 - shift, shift] and a scale of one half into a 2 x 2 box. Samples past the child's edge repeat its last
 * texel.
 */
private class FilterLayer(
  context: Context,
  child: ChainLayer,
  width: Int,
  height: Int,
  private val scale: Float,
  private val shift: Float,
) : ChainLayer(context, width, height) {
  /** The scale the child is drawn at. */
  val childScale = when {
    scale != 1f -> scale
    shift >= 0f -> UNIT
    else -> 1f / UNIT
  }

  init {
    child.pivotX = 0f
    child.pivotY = 0f
    child.scaleX = childScale
    child.scaleY = childScale
    addView(child, LayoutParams(child.fixedWidth, child.fixedHeight))
  }

  override fun dispatchDraw(canvas: Canvas) {
    val save = canvas.save()
    canvas.translate(-shift * scale, -shift * scale)
    super.dispatchDraw(canvas)
    canvas.restoreToCount(save)
    coverLastTexels(canvas)
    drawMask(canvas)
  }
}

/**
 * One step of a progressive blur on the way back up. `upper` is the coarser result, already multiplied by its
 * own gradient, and is drawn first at `scale` (2, or 1 at the coarsest level). `base` is this level's own image
 * from the way down and is then drawn behind it, so it shows where the coarser result is transparent. `base`
 * belongs to another parent and is only referenced here.
 *
 * The order matters before Android 12: HWUI records damage the first time it meets a node in a frame.
 * Reaching the whole chain through `upper` first damages every layer in dependency order. Meeting `base`
 * first would leave the deeper layers stale.
 */
private class MixLayer(
  context: Context,
  upper: ChainLayer,
  private val base: ChainLayer,
  scale: Float,
  private val baseShift: Float,
) : ChainLayer(context, (upper.fixedWidth * scale).toInt(), (upper.fixedHeight * scale).toInt()) {
  init {
    upper.pivotX = 0f
    upper.pivotY = 0f
    upper.scaleX = if (scale == 1f) UNIT else scale
    upper.scaleY = if (scale == 1f) UNIT else scale
    addView(upper, LayoutParams(upper.fixedWidth, upper.fixedHeight))
    // Drawing behind onto the empty layer of its real parent is the same as drawing over.
    base.setLayerType(View.LAYER_TYPE_HARDWARE, Paint().apply { xfermode = PorterDuffXfermode(PorterDuff.Mode.DST_OVER) })
  }

  override fun dispatchDraw(canvas: Canvas) {
    super.dispatchDraw(canvas)
    val save = canvas.save()
    canvas.translate(-baseShift, -baseShift)
    canvas.scale(UNIT / base.scaleX, UNIT / base.scaleY)
    drawChild(canvas, base, drawingTime)
    canvas.restoreToCount(save)
    coverLastTexels(canvas)
    drawMask(canvas)
  }
}

/** How many of a level's texels a shared chain's mask reaches past a target's area where no other target is near. */
private const val MASK_REACH = 3f

/**
 * An area that a shared chain shows at its own strength, in the host's coordinates: one uniform sigma, or a gradient
 * from `startSigma` to `endSigma` along `axis`. `margins` are how far its masks may reach past each side of the area
 * without reaching another target's.
 */
internal class BlurTarget {
  val area = RectF()
  var startSigma = 0f
  var endSigma = 0f
  var axis = BlurAxis.VERTICAL
  val margins = RectF()
}

/** One target's share of a layer's mask: a constant alpha or a gradient, applied with DST_IN over `rect` only. */
internal class MaskShape {
  val rect = RectF()
  private var alpha = 1f
  private var gradient = false
  private var vertical = true
  private var start = 0f
  private var end = 0f

  /** Set up on the shape that draws, and kept from frame to frame: a moving target changes only its fields. */
  private var paint: Paint? = null
  private var shader: LinearGradient? = null
  private var shaderVertical = true
  private var shaderStart = Float.NaN
  private var shaderEnd = Float.NaN
  private val shaderMatrix = Matrix()

  fun setAlpha(value: Float) {
    gradient = false
    alpha = value
  }

  fun setGradient(alongY: Boolean, first: Float, second: Float) {
    gradient = true
    vertical = alongY
    start = first
    end = second
  }

  fun sameAs(other: MaskShape): Boolean =
    rect == other.rect && gradient == other.gradient && if (gradient) vertical == other.vertical && start == other.start && end == other.end else alpha == other.alpha

  fun copyFrom(other: MaskShape) {
    rect.set(other.rect)
    alpha = other.alpha
    gradient = other.gradient
    vertical = other.vertical
    start = other.start
    end = other.end
  }

  fun draw(canvas: Canvas) {
    val level = Math.round(alpha * 255f)
    if (!gradient && level >= 255) return
    val current = paint ?: Paint().also { paint = it }
    if (gradient) {
      var unit = shader
      if (unit == null || shaderVertical != vertical) {
        // From 0 to 1 along the axis, placed by the local matrix.
        unit = LinearGradient(0f, 0f, if (vertical) 0f else 1f, if (vertical) 1f else 0f, 0x00000000, 0xff000000.toInt(), Shader.TileMode.CLAMP)
        shader = unit
        shaderVertical = vertical
        shaderStart = Float.NaN
      }
      if (shaderStart != start || shaderEnd != end) {
        shaderStart = start
        shaderEnd = end
        if (vertical) shaderMatrix.setScale(1f, end - start) else shaderMatrix.setScale(end - start, 1f)
        if (vertical) shaderMatrix.postTranslate(0f, start) else shaderMatrix.postTranslate(start, 0f)
        unit.setLocalMatrix(shaderMatrix)
      }
      current.shader = unit
      current.color = 0xff000000.toInt()
      current.xfermode = keepBelowAlpha
    } else {
      current.shader = null
      current.color = level shl 24
      current.xfermode = keepBelowAlpha
    }
    canvas.drawRect(rect, current)
  }
}

private val keepBelowAlpha = PorterDuffXfermode(PorterDuff.Mode.DST_IN)
