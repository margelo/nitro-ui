package com.margelo.nitro.renderer

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.RectF
import android.view.View
import android.view.ViewGroup
import android.view.animation.AnimationUtils
import java.lang.ref.WeakReference
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.roundToInt

/**
 * One CPU blur for every uniform blur view over the same source with the same radius whose own transform is
 * a translation, the counterpart of [SharedBackdrop] on the CPU path. The software capture walks the whole
 * source each time, so per view it cost as much as a capture for the whole union. The union of the views'
 * areas is captured and blurred once per change instead, at the scale that one view of the union's size would
 * use, and each view draws its part of the output with its own offset and clip.
 *
 * When views of several radii blur the same source, the groups share one capture instead ([SharedCpuCapture]) and
 * each blurs only the parts of it that its members show.
 *
 * Views that are scaled or rotated keep a [CpuBackdropRenderer] of their own, and so does a draw into a software
 * canvas.
 */
internal class SharedCpuBackdrop(source: BlurTargetGroup, val radius: Float, val host: ViewGroup) {
  private val source = WeakReference(source)
  private val members = ArrayList<WeakReference<View>>()
  private val area = RectF()
  private val memberArea = RectF()
  private val sourceToHost = Matrix()
  private val captured = Matrix()
  private val capturedArea = RectF()
  private val sourceBounds = RectF()
  private val paint = Paint(Paint.FILTER_BITMAP_FLAG)
  private val destination = RectF()
  private val part = Rect()
  private var revision = 0
  private var alpha = 1f
  private var underlay = 0
  private var frame: CpuBlurFrame? = null

  /** The shared capture this group blurs from, or null while it captures on its own. */
  private var shared: SharedCpuCapture? = null
  private val regions = ArrayList<Region>()
  private var regionCount = 0
  private var blurredGeneration = -1
  private var sharedOutput = false
  /** The level of the shared capture that the regions blur, see [SharedCpuCapture.levelFor]. */
  private var level = 0
  /** Whether the regions must be blurred again at the next draw. */
  private var stale = false
  /** The frame in which a draw last brought the regions up to date. */
  private var settledAt = -1L
  private val regionRect = Rect()
  private val boundsRect = Rect()
  private val shownUnion = RectF()

  /**
   * A part of the shared capture that this group blurs: the area of one member, or of all of them, plus the reach.
   * `x` and `y` are its offset in the capture's texels.
   */
  private class Region {
    var member: WeakReference<View>? = null
    var x = 0
    var y = 0

    /** The texels of [output] in use. The bitmap has slack, so that a member moving by a fraction of a texel keeps it. */
    var width = 0
    var height = 0
    var output: Bitmap? = null
    var sigmas = FloatArray(0)

    /** What the region shows, relative to the capture's area. */
    val shown = RectF()
  }

  fun join(member: View) {
    if (members.any { it.get() === member }) return
    members += WeakReference(member)
    source.get()?.let { it.sharedCpuVersion++ }
  }

  /** Removes a member. The last one releases the bitmaps. */
  fun leave(member: View) {
    members.removeAll { it.get().let { view -> view == null || view === member } }
    source.get()?.let { it.sharedCpuVersion++ }
    if (members.isNotEmpty()) return
    frame = null
    source.get()?.forgetSharedCpuBackdrop(radius, this)
  }

  /** Drops the bitmaps and every member, for example when the source moved to another parent. */
  fun release() {
    members.clear()
    frame = null
    dropRegions()
  }

  val hasMembers: Boolean get() = members.any { it.get() != null }

  /**
   * Adds the members' areas, in the host's coordinates and within `clip` when given, to `union`. Returns how many members
   * there are.
   */
  fun unionMembers(union: RectF, clip: RectF? = null): Int {
    var count = 0
    for (reference in members) {
      val member = reference.get() ?: continue
      val x = member.left + member.translationX
      val y = member.top + member.translationY
      memberArea.set(x, y, x + member.width, y + member.height)
      if (clip == null || memberArea.intersect(clip)) union.union(memberArea)
      count++
    }
    return count
  }

  /**
   * Captures and blurs the union of the members' areas again when the source or the members changed, and
   * invalidates the members when the output changed.
   */
  fun update(source: BlurTargetGroup, parameters: BackdropParameters) {
    area.setEmpty()
    var count = 0
    for (reference in members) {
      val member = reference.get() ?: continue
      val x = member.left + member.translationX
      val y = member.top + member.translationY
      memberArea.set(x, y, x + member.width, y + member.height)
      area.union(memberArea)
      count++
    }
    if (area.isEmpty) return
    if (updateShared(source)) return
    shared = null
    dropRegions()
    sourceToHost.setTranslate(source.left.toFloat(), source.top.toFloat())
    sourceToHost.preConcat(source.matrix)
    val current = frame
    val nextUnderlay = source.underlayColor
    // Over an opaque underlay the source's opacity is part of the capture.
    if (current != null && revision == source.drawingRevision && captured == sourceToHost && capturedArea == area &&
        underlay == nextUnderlay && (nextUnderlay == 0 || alpha == source.alpha)) {
      if (alpha != source.alpha) {
        alpha = source.alpha
        invalidateMembers()
      }
      return
    }
    alpha = source.alpha
    underlay = nextUnderlay
    revision = source.drawingRevision
    captured.set(sourceToHost)
    capturedArea.set(area)

    // Room for members that move relative to each other, so that the bitmaps are not allocated again on every
    // frame. A single member keeps the exact size, as on a view's own CPU blur.
    val slack = if (count > 1) SLACK else 1
    val width = ceil(area.width() / slack).toInt() * slack
    val height = ceil(area.height() / slack).toInt() * slack
    val scale = CpuBlurFrame.scaleFor(parameters.maximumRadius, width, height)
    val previous = current?.parameters
    val next = if (current != null && previous != null && previous.width == width && previous.height == height && previous.axis == parameters.axis &&
        previous.start == parameters.start && previous.end == parameters.end && current.scale == scale) {
      current
    } else {
      CpuBlurFrame(BackdropParameters(parameters.axis, parameters.start, parameters.end, width, height), scale)
    }
    frame = next
    sourceBounds.set(0f, 0f, source.width.toFloat(), source.height.toFloat())
    sourceToHost.mapRect(sourceBounds)
    sourceBounds.offset(-area.left, -area.top)
    next.sourceBounds.set(sourceBounds)

    val canvas = next.canvas
    next.capture.eraseColor(underlay)
    next.opaque = underlay != 0
    val save = canvas.save()
    val drawn = try {
      canvas.translate(next.padding.toFloat(), next.padding.toFloat())
      canvas.scale(1f / next.scale, 1f / next.scale)
      canvas.translate(-area.left, -area.top)
      canvas.concat(sourceToHost)
      drawCapture(canvas, source, next.opaque)
    } finally {
      canvas.restoreToCount(save)
    }
    if (!drawn) {
      next.hasOutput = false
      invalidateMembers()
      return
    }
    next.applyBlur(area.width(), area.height())
    invalidateMembers()
  }

  /**
   * Blurs from the source's shared capture when groups of other radii use it too and the capture's scale leaves this
   * radius enough texels. Returns false to capture on this group's own instead.
   */
  private fun updateShared(source: BlurTargetGroup, redrawMembers: Boolean = true): Boolean {
    val groups = source.sharedCpuGroups
    var others = 0
    for (group in groups) if (group !== this && group.host === host && group.hasMembers) others++
    if (others == 0) {
      // Alone, this group has no one to share a capture with.
      source.releaseSharedCpuCapture()
      return false
    }
    val capture = source.sharedCpuCapture(host)
    capture.update(source, groups)
    val sigma = backdropSigma(radius, backdropDownscale(radius))
    if (!capture.serves(sigma)) return false
    var redraw = alpha != source.alpha
    alpha = source.alpha
    if (shared !== capture) {
      shared = capture
      frame = null
      blurredGeneration = -1
      sharedOutput = false
      stale = false
      redraw = true
    }
    if (!capture.drawn) {
      if (sharedOutput) {
        sharedOutput = false
        redraw = true
      }
    } else if ((layoutRegions(capture, sigma) || blurredGeneration != capture.generation) && !stale) {
      // The blur waits for the first draw of a member: a group that joins later in this frame can still take the
      // capture again, and the groups before it would then show regions of the previous one.
      stale = true
      redraw = true
    }
    if (redraw && redrawMembers) invalidateMembers()
    return true
  }

  /**
   * Moves this group to the shared capture at its first draw of a frame when it updated before any other group joined,
   * as the first group over a source does in the first frame. A static screen would not update it again. Returns
   * whether it moved.
   */
  private fun joinedLate(): Boolean {
    val frameTime = AnimationUtils.currentAnimationTimeMillis()
    if (frameTime == checkedAt) return false
    checkedAt = frameTime
    val source = source.get() ?: return false
    // The members are drawing already, so they are not invalidated again.
    if (source.sharedCpuGroups.size < 2 || !updateShared(source, redrawMembers = false)) return false
    frame = null
    return true
  }

  private var checkedAt = -1L

  /** Blurs the regions from the capture as it is after every group's update in this frame, when that changed them. */
  private fun blurShared(capture: SharedCpuCapture): Boolean {
    if (capture.bitmap == null || !capture.drawn) return false
    // Every member's draw comes after every update in a frame, so the first draw of the frame settles the regions.
    val frameTime = AnimationUtils.currentAnimationTimeMillis()
    if (frameTime == settledAt && !stale && blurredGeneration == capture.generation) return sharedOutput
    settledAt = frameTime
    val sigma = backdropSigma(radius, backdropDownscale(radius))
    val changed = layoutRegions(capture, sigma)
    if (changed || stale || blurredGeneration != capture.generation) {
      val input = capture.level(level) ?: return false
      for (index in 0 until regionCount) blurRegion(capture, input, regions[index])
      blurredGeneration = capture.generation
      stale = false
      sharedOutput = true
    }
    return sharedOutput
  }

  /**
   * Places the regions over the capture: one per member, or one for the union of the members when that is not larger
   * than theirs together. Returns whether a region moved or changed size.
   */
  private fun layoutRegions(capture: SharedCpuCapture, sigma: Float): Boolean {
    val nextLevel = capture.levelFor(sigma)
    val texelSigma = capture.texelSigma(sigma, nextLevel)
    var changed = nextLevel != level
    level = nextLevel
    val reach = ceil(3f * texelSigma).toInt()
    var separate = 0L
    var count = 0
    boundsRect.setEmpty()
    for (reference in members) {
      val member = reference.get() ?: continue
      regionOf(capture, member.left + member.translationX, member.top + member.translationY, member.width.toFloat(), member.height.toFloat(), reach, regionRect)
      separate += regionRect.width().toLong() * regionRect.height()
      boundsRect.union(regionRect)
      count++
    }
    val together = boundsRect.width().toLong() * boundsRect.height() <= separate
    if (together) {
      shownUnion.setEmpty()
      unionMembers(shownUnion)
      shownUnion.offset(-capture.area.left, -capture.area.top)
    }
    val nextCount = if (together) 1 else count
    if (nextCount != regionCount) changed = true
    while (regions.size < nextCount) regions += Region()
    regionCount = nextCount
    var index = 0
    for (reference in members) {
      val member = reference.get() ?: continue
      if (together) {
        regionRect.set(boundsRect)
      } else {
        regionOf(capture, member.left + member.translationX, member.top + member.translationY, member.width.toFloat(), member.height.toFloat(), reach, regionRect)
      }
      val region = regions[index]
      if (region.member?.get() !== member) {
        region.member = WeakReference(member)
        changed = true
      }
      val output = region.output
      if (output == null || output.width < regionRect.width() || output.height < regionRect.height() ||
          output.width > 2 * regionRect.width() + OUTPUT_SLACK || output.height > 2 * regionRect.height() + OUTPUT_SLACK) {
        // The exact size at first, and some to spare once a region had to grow, as a moving member's does.
        val slack = if (output == null) 0 else OUTPUT_SLACK
        region.output = Bitmap.createBitmap(regionRect.width() + slack, regionRect.height() + slack, Bitmap.Config.ARGB_8888)
        changed = true
      }
      if (region.x != regionRect.left || region.y != regionRect.top || region.width != regionRect.width() || region.height != regionRect.height()) {
        changed = true
      }
      region.width = regionRect.width()
      region.height = regionRect.height()
      region.x = regionRect.left
      region.y = regionRect.top
      if (together) {
        region.shown.set(shownUnion)
      } else {
        val x = member.left + member.translationX - capture.area.left
        val y = member.top + member.translationY - capture.area.top
        region.shown.set(x, y, x + member.width, y + member.height)
      }
      val rows = region.output?.height ?: 0
      if (region.sigmas.size != rows || region.sigmas.firstOrNull() != texelSigma) {
        if (region.sigmas.size != rows) region.sigmas = FloatArray(rows)
        region.sigmas.fill(texelSigma)
        changed = true
      }
      index++
      if (together) break
    }
    return changed
  }

  /** The texels of the capture's [level] that show an area of the host plus `reach` texels around it. */
  private fun regionOf(capture: SharedCpuCapture, x: Float, y: Float, width: Float, height: Float, reach: Int, out: Rect) {
    val texel = capture.texel(level)
    val originX = capture.origin - capture.area.left
    val originY = capture.origin - capture.area.top
    val columns = capture.levelWidth(level)
    val rows = capture.levelHeight(level)
    out.set(
      (floor((x + originX) / texel).toInt() - reach).coerceIn(0, columns - 1),
      (floor((y + originY) / texel).toInt() - reach).coerceIn(0, rows - 1),
      (ceil((x + width + originX) / texel).toInt() + reach).coerceIn(1, columns),
      (ceil((y + height + originY) / texel).toInt() + reach).coerceIn(1, rows),
    )
  }

  private fun blurRegion(capture: SharedCpuCapture, input: Bitmap, region: Region) {
    val output = region.output ?: return
    val texel = capture.texel(level)
    val origin = capture.origin
    val bounds = capture.sourceBounds
    // Repeat the source's border only where the source ends at or before the edge of what the region shows. Keep
    // actual transparency inside it.
    var sides = 0
    if (!bounds.isEmpty) {
      val shown = region.shown
      if (bounds.left <= shown.left) sides = sides or 1
      if (bounds.top <= shown.top) sides = sides or 2
      if (bounds.right >= shown.right) sides = sides or 4
      if (bounds.bottom >= shown.bottom) sides = sides or 8
    }
    // The capture repeats the source's last pixels itself past the edges it filled, finer than a texel.
    sides = sides and capture.filledSides.inv()
    BackdropBoxBlur.filter(
      input,
      output,
      region.sigmas,
      true,
      region.x,
      region.y,
      region.width,
      region.height,
      ceil((bounds.left + origin) / texel).toInt() - region.x,
      ceil((bounds.top + origin) / texel).toInt() - region.y,
      floor((bounds.right + origin) / texel).toInt() - region.x,
      floor((bounds.bottom + origin) / texel).toInt() - region.y,
      sides,
    )
  }

  private fun dropRegions() {
    regions.clear()
    regionCount = 0
    blurredGeneration = -1
    sharedOutput = false
    stale = false
  }

  internal fun invalidateMembers() {
    for (reference in members) reference.get()?.invalidate()
  }

  private companion object {
    /** The union's bitmaps grow and shrink in steps of this many pixels. */
    const val SLACK = 64

    /**
     * Texels a region's output has to spare on each axis once it had to grow, so that a member moving by a fraction of a
     * texel keeps its bitmap. Few, since the whole bitmap is uploaded to the GPU whenever it changes.
     */
    const val OUTPUT_SLACK = 4
  }

  /** The offset of the shared area from `member`. It changes when the member moves within an unchanged area. */
  fun offsetX(member: View): Float = (shared?.area ?: capturedArea).left - member.left - member.translationX

  fun offsetY(member: View): Float = (shared?.area ?: capturedArea).top - member.top - member.translationY

  /** Draws the blurred backdrop in `member`'s coordinates. */
  fun draw(canvas: Canvas, member: View) {
    val capture = shared ?: if (joinedLate()) shared else null
    if (capture != null) {
      drawShared(canvas, member, capture)
      return
    }
    val frame = frame ?: return
    if (!frame.hasOutput) return
    val source = source.get() ?: return
    paint.alpha = if (frame.opaque) 255 else (source.alpha * 255).roundToInt()
    // Only the member's part of the output, with a texel around it for the filtering.
    val scale = frame.scale
    val memberX = -offsetX(member)
    val memberY = -offsetY(member)
    part.set(
      (floor(memberX / scale).toInt() + frame.padding - 1).coerceIn(0, frame.width),
      (floor(memberY / scale).toInt() + frame.padding - 1).coerceIn(0, frame.height),
      (ceil((memberX + member.width) / scale).toInt() + frame.padding + 1).coerceIn(0, frame.width),
      (ceil((memberY + member.height) / scale).toInt() + frame.padding + 1).coerceIn(0, frame.height),
    )
    if (part.isEmpty) return
    destination.set(
      (part.left - frame.padding) * scale - memberX,
      (part.top - frame.padding) * scale - memberY,
      (part.right - frame.padding) * scale - memberX,
      (part.bottom - frame.padding) * scale - memberY,
    )
    canvas.drawBitmap(frame.output, part, destination, paint)
  }

  private fun drawShared(canvas: Canvas, member: View, capture: SharedCpuCapture) {
    if (!blurShared(capture)) return
    val source = source.get() ?: return
    var region: Region? = null
    for (index in 0 until regionCount) {
      val candidate = regions[index]
      if (regionCount == 1 || candidate.member?.get() === member) {
        region = candidate
        break
      }
    }
    val output = region?.output ?: return
    paint.alpha = if (capture.opaque) 255 else (source.alpha * 255).roundToInt()
    // The member's part of the region, with a texel around it for the filtering, in the region's texels.
    val texel = capture.texel(level)
    val origin = capture.origin
    val memberX = -offsetX(member)
    val memberY = -offsetY(member)
    part.set(
      (floor((memberX + origin) / texel).toInt() - region.x - 1).coerceIn(0, region.width),
      (floor((memberY + origin) / texel).toInt() - region.y - 1).coerceIn(0, region.height),
      (ceil((memberX + member.width + origin) / texel).toInt() - region.x + 1).coerceIn(0, region.width),
      (ceil((memberY + member.height + origin) / texel).toInt() - region.y + 1).coerceIn(0, region.height),
    )
    if (part.isEmpty) return
    // Nothing past the source, as on the layer path.
    val bounds = capture.sourceBounds
    canvas.save()
    canvas.clipRect(bounds.left - memberX, bounds.top - memberY, bounds.right - memberX, bounds.bottom - memberY)
    destination.set(
      (part.left + region.x) * texel - origin - memberX,
      (part.top + region.y) * texel - origin - memberY,
      (part.right + region.x) * texel - origin - memberX,
      (part.bottom + region.y) * texel - origin - memberY,
    )
    canvas.drawBitmap(output, part, destination, paint)
    canvas.restore()
  }
}
