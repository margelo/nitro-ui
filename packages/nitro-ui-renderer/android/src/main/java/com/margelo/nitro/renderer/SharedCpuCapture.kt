package com.margelo.nitro.renderer

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Picture
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.graphics.Rect
import android.graphics.RectF
import android.os.Build
import android.view.View
import android.view.ViewGroup
import android.view.animation.AnimationUtils
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.log2
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.sqrt

/**
 * One software capture of a source for the shared CPU blurs of all its radii. The capture does not depend on the
 * radius, only the filter does, so the groups of different radii blur their parts of one capture instead of capturing
 * the source each. It covers the union of every group's members plus the largest reach, at the scale that one view of
 * that union would use. See [SharedCpuBackdrop].
 */
internal class SharedCpuCapture(val host: ViewGroup) {
  private val sourceToHost = Matrix()
  private val captured = Matrix()
  private val nextArea = RectF()

  /** The union of the members, in the host's coordinates, as last captured. */
  val area = RectF()

  /** The source's bounds relative to [area]. */
  val sourceBounds = RectF()

  /** Pixels per texel. */
  var scale = 1f
    private set

  /** Texels around [area] for the largest reach. */
  var padding = 0
    private set
  var bitmap: Bitmap? = null
    private set
  private var canvas: Canvas? = null

  /** Whether the capture starts from an opaque underlay and has the source's opacity applied already. */
  var opaque = false
    private set

  /** Whether the last capture drew the source. A source that a software canvas cannot draw leaves it false. */
  var drawn = false
    private set

  /** Changes whenever the capture is taken again, so that the groups know to filter again. */
  var generation = 0
    private set

  /**
   * The sides past which the capture repeats the source's last pixel row or column itself: 1 left, 2 top, 4 right,
   * 8 bottom. The groups do not repeat their regions' borders there. See [fillMargins].
   */
  var filledSides = 0
    private set
  private var revision = 0
  private var alpha = 1f
  private var underlay = 0

  private var updatedAt = -1L
  private var version = -1

  /** Whether the capture serves two or more groups. While it does not, it holds no bitmaps. */
  var active = false
    private set

  /**
   * Brings the capture up to date for `groups`. It serves the groups whose sigma spans [MINIMUM_TEXEL_SIGMA] texels or
   * more at its scale, and only while two or more do. It takes the source again only when the source, its own area or
   * its scale changed, and its area holds still while the members move within it, see [anchor], so that one moving
   * member leaves the other groups' blurs as they are.
   */
  fun update(source: BlurTargetGroup, groups: Collection<SharedCpuBackdrop>) {
    // Every group calls this before each frame, with the members where they will draw, so once per frame is enough, and
    // again when a group or a member joined or left. Each pass looks at every member, which for 72 radii cost 11 ms per
    // frame on a Redmi Note 5.
    val frame = AnimationUtils.currentAnimationTimeMillis()
    if (frame == updatedAt && source.sharedCpuVersion == version) return
    updatedAt = frame
    version = source.sharedCpuVersion
    sourceToHost.setTranslate(source.left.toFloat(), source.top.toFloat())
    sourceToHost.preConcat(source.matrix)
    sourceInHost.set(0f, 0f, source.width.toFloat(), source.height.toFloat())
    sourceToHost.mapRect(sourceInHost)
    // Members count only within the source and the largest reach around it: a sheet parked below the screen neither
    // stretches the capture nor changes it while it waits.
    var widest = 0f
    for (group in groups) if (group.host === host && group.hasMembers) widest = max(widest, group.radius)
    val reach = 3f * backdropSigma(widest, backdropDownscale(widest))
    reachable.set(sourceInHost.left - reach, sourceInHost.top - reach, sourceInHost.right + reach, sourceInHost.bottom + reach)
    // The scale of one capture for every group's members decides which groups a capture can serve.
    nextArea.setEmpty()
    for (group in groups) if (group.host === host) group.unionMembers(nextArea, reachable)
    if (nextArea.isEmpty) {
      release()
      return
    }
    val trial = quantizedScale(widest, nextArea)
    nextArea.setEmpty()
    var nextRadius = 0f
    for (group in groups) {
      if (group.host !== host || !serves(group.radius, trial)) continue
      if (group.unionMembers(nextArea, reachable) > 0) nextRadius = max(nextRadius, group.radius)
    }
    if (nextArea.isEmpty) {
      release()
      return
    }
    anchor(nextArea, sourceInHost)
    val nextScale = quantizedScale(nextRadius, anchored)
    // The anchored area can be larger, and its scale coarser, than the trial's.
    var served = 0
    for (group in groups) if (group.host === host && serves(group.radius, nextScale) && group.hasMembers) served++
    if (served < 2) {
      release()
      return
    }
    // Two groups again: a release that was waiting since an earlier frame is called off, and the bitmaps stay.
    releaseAt = -1L
    val nextUnderlay = source.underlayColor
    // In steps of four texels, so that a largest radius that changes a little does not take the source again.
    val nextPadding = (ceil(3f * backdropSigma(nextRadius, backdropDownscale(nextRadius)) / nextScale / 4f).toInt()) * 4
    // Over an opaque underlay the source's opacity is part of the capture.
    if (active && bitmap != null && revision == source.drawingRevision && captured == sourceToHost && area == anchored && padding == nextPadding &&
        scale == nextScale && underlay == nextUnderlay && (nextUnderlay == 0 || alpha == source.alpha)) {
      alpha = source.alpha
      return
    }
    active = true
    alpha = source.alpha
    underlay = nextUnderlay
    revision = source.drawingRevision
    captured.set(sourceToHost)
    area.set(anchored)
    // A multiple of the coarsest level's texel, so that every level halves the one before it exactly.
    val multiple = 1 shl MAXIMUM_LEVEL
    val bitmapWidth = (ceil(area.width() / nextScale).toInt() + nextPadding * 2 + multiple - 1) / multiple * multiple
    val bitmapHeight = (ceil(area.height() / nextScale).toInt() + nextPadding * 2 + multiple - 1) / multiple * multiple
    var target = bitmap
    if (target == null || target.width != bitmapWidth || target.height != bitmapHeight) {
      target = Bitmap.createBitmap(bitmapWidth, bitmapHeight, Bitmap.Config.ARGB_8888)
      bitmap = target
      canvas = Canvas(target)
    }
    scale = nextScale
    padding = nextPadding
    sourceBounds.set(sourceInHost)
    sourceBounds.offset(-area.left, -area.top)
    val canvas = canvas ?: return
    target.eraseColor(underlay)
    opaque = underlay != 0
    val recorded = record(source)
    drawn = recorded != null && run {
      val save = canvas.save()
      canvas.translate(padding.toFloat(), padding.toFloat())
      canvas.scale(1f / scale, 1f / scale)
      canvas.translate(-area.left, -area.top)
      canvas.concat(sourceToHost)
      val replayed = replay(canvas, recorded, source)
      canvas.restoreToCount(save)
      replayed
    }
    filledSides = if (drawn && recorded != null) fillMargins(source, recorded, target, canvas) else 0
    // The recording holds the source's bitmaps until it is replaced, so it is replaced with an empty one now.
    recorder.beginRecording(1, 1)
    recorder.endRecording()
    generation++
    // Groups that updated earlier in this frame blur from the new capture when their members draw.
    for (group in groups) if (group.host === host) group.invalidateMembers()
  }

  /**
   * Records the source once, so that the capture and the strips along its edges replay it rather than each walking the
   * source's views again. Returns null when a software canvas cannot draw the source, as [drawCapture] reports: from
   * Android 9 a recording takes a hardware bitmap and only its replay into a software canvas would throw.
   */
  private fun record(source: View): Picture? {
    val recording = recorder.beginRecording(max(source.width, 1), max(source.height, 1))
    val recorded = try {
      source.draw(recording)
      true
    } catch (error: IllegalArgumentException) {
      false
    } catch (error: IllegalStateException) {
      false
    } catch (error: UnsupportedOperationException) {
      false
    } finally {
      recorder.endRecording()
    }
    if (!recorded || Build.VERSION.SDK_INT >= 28 && recorder.requiresHardwareAcceleration()) return null
    return recorder
  }

  /**
   * Draws the recorded source as [drawCapture] draws the source: with its opacity over an opaque underlay. Returns false
   * when the software canvas cannot draw it.
   */
  private fun replay(canvas: Canvas, recorded: Picture, source: View): Boolean {
    val save = canvas.save()
    try {
      if (opaque && source.alpha < 1f) {
        canvas.saveLayerAlpha(0f, 0f, source.width.toFloat(), source.height.toFloat(), (source.alpha * 255).roundToInt())
      }
      canvas.drawPicture(recorded)
    } catch (error: IllegalArgumentException) {
      return false
    } catch (error: IllegalStateException) {
      return false
    } catch (error: UnsupportedOperationException) {
      return false
    } finally {
      canvas.restoreToCount(save)
    }
    return true
  }

  private val recorder = Picture()

  /**
   * Whether the capture serves a group of `sigma` now. Not while its release waits for the next frame: it was not taken
   * again for this one.
   */
  fun serves(sigma: Float): Boolean = active && bitmap != null && releaseAt == -1L && texelSigma(sigma, 0) >= MINIMUM_TEXEL_SIGMA

  private fun serves(radius: Float, scale: Float): Boolean =
    texelSigmaAt(backdropSigma(radius, backdropDownscale(radius)), 0, scale) >= MINIMUM_TEXEL_SIGMA

  /**
   * Drops the bitmaps while no two groups share the capture, at the first call in a later frame: a group that took its
   * blur from them in this frame still draws it.
   */
  fun release() {
    if (!active && bitmap == null) return
    val frame = AnimationUtils.currentAnimationTimeMillis()
    if (releaseAt == -1L) releaseAt = frame else if (frame != releaseAt) drop()
  }

  private var releaseAt = -1L

  /** Drops the bitmaps now. */
  fun drop() {
    releaseAt = -1L
    if (!active && bitmap == null) return
    active = false
    bitmap = null
    canvas = null
    drawn = false
    filledSides = 0
    area.setEmpty()
    levels.fill(null)
    levelCanvases.fill(null)
    levelGenerations.fill(-1)
    strips.fill(null)
    stripCanvases.fill(null)
    cornerPixel = null
    cornerCanvas = null
    generation++
  }

  /**
   * Sets [anchored] to the area to capture for `needed`: the current one while it holds `needed` and is no more than
   * half again as large, or two [SLACK]s larger, on either axis; or else `needed` grown by [SLACK] into the source and
   * snapped outward to whole [ANCHOR]s of the host's pixels. A member moving within it, as a sheet sliding in does,
   * then leaves the capture as it is.
   */
  private fun anchor(needed: RectF, source: RectF) {
    val current = area
    if (active && current.contains(needed) && current.width() <= max(1.5f * needed.width(), needed.width() + 2 * SLACK) &&
        current.height() <= max(1.5f * needed.height(), needed.height() + 2 * SLACK)) {
      anchored.set(current)
      return
    }
    anchored.set(
      floor(min(needed.left, max(needed.left - SLACK, source.left)) / ANCHOR) * ANCHOR,
      floor(min(needed.top, max(needed.top - SLACK, source.top)) / ANCHOR) * ANCHOR,
      ceil(max(needed.right, min(needed.right + SLACK, source.right)) / ANCHOR) * ANCHOR,
      ceil(max(needed.bottom, min(needed.bottom + SLACK, source.bottom)) / ANCHOR) * ANCHOR,
    )
  }

  /** [CpuBlurFrame.scaleFor] rounded up to steps of about 9%, so that a radius or area that changes a little keeps it. */
  private fun quantizedScale(radius: Float, rect: RectF): Float {
    val exact = CpuBlurFrame.scaleFor(radius, ceil(rect.width()).toInt(), ceil(rect.height()).toInt())
    return 2f.pow(ceil(log2(exact) * 8f) / 8f)
  }

  private val anchored = RectF()

  /**
   * Fills the texels whose centers lie past the source's edges with the source's last pixel column or row, and the
   * corners with its corner pixels. The groups' regions would otherwise repeat their last whole texel there, which
   * here averages several pixels: dark content that ends a pixel or two before the edge then darkened the blur along
   * it. A side costs one more replay of the recorded source, into a one pixel strip, and only when the capture is
   * taken again. Returns the sides it filled.
   */
  private fun fillMargins(source: View, recorded: Picture, target: Bitmap, canvas: Canvas): Int {
    val columns = target.width
    val rows = target.height
    // The software canvas draws a view's rectangle into the texels whose centers it covers, so a margin starts at the
    // first texel whose center lies past the edge.
    val leftColumn = ceil((sourceBounds.left + origin) / scale - 0.5f).toInt().coerceIn(0, columns)
    val rightColumn = ceil((sourceBounds.right + origin) / scale - 0.5f).toInt().coerceIn(0, columns)
    val topRow = ceil((sourceBounds.top + origin) / scale - 0.5f).toInt().coerceIn(0, rows)
    val bottomRow = ceil((sourceBounds.bottom + origin) / scale - 0.5f).toInt().coerceIn(0, rows)
    if (leftColumn >= rightColumn || topRow >= bottomRow) return 0
    var sides = 0
    if (leftColumn > 0) sides = sides or LEFT
    if (topRow > 0) sides = sides or TOP
    if (rightColumn < columns) sides = sides or RIGHT
    if (bottomRow < rows) sides = sides or BOTTOM
    for (side in SIDES) if (has(sides, side) && !drawStrip(source, recorded, side, columns, rows)) sides = sides and side.inv()
    if (sides == 0) return 0
    val fromRow = if (has(sides, TOP)) topRow else 0
    val toRow = if (has(sides, BOTTOM)) bottomRow else rows
    val fromColumn = if (has(sides, LEFT)) leftColumn else 0
    val toColumn = if (has(sides, RIGHT)) rightColumn else columns
    if (has(sides, LEFT)) stretch(canvas, LEFT, 0, fromRow, 1, toRow, 0, fromRow, leftColumn, toRow)
    if (has(sides, RIGHT)) stretch(canvas, RIGHT, 0, fromRow, 1, toRow, rightColumn, fromRow, columns, toRow)
    if (has(sides, TOP)) stretch(canvas, TOP, fromColumn, 0, toColumn, 1, fromColumn, 0, toColumn, topRow)
    if (has(sides, BOTTOM)) stretch(canvas, BOTTOM, fromColumn, 0, toColumn, 1, fromColumn, bottomRow, toColumn, rows)
    // A corner repeats the source's corner pixel. The strips' end texels would not do: a column strip's texels average
    // several rows, and a row strip's several columns.
    if (has(sides, LEFT or TOP)) fillCorner(source, recorded, canvas, LEFT or TOP, 0, 0, leftColumn, topRow)
    if (has(sides, RIGHT or TOP)) fillCorner(source, recorded, canvas, RIGHT or TOP, rightColumn, 0, columns, topRow)
    if (has(sides, LEFT or BOTTOM)) fillCorner(source, recorded, canvas, LEFT or BOTTOM, 0, bottomRow, leftColumn, rows)
    if (has(sides, RIGHT or BOTTOM)) fillCorner(source, recorded, canvas, RIGHT or BOTTOM, rightColumn, bottomRow, columns, rows)
    return sides
  }

  /** Draws the source's pixel at `corner` into one pixel and stretches it over the texels (`x0`, `y0`, `x1`, `y1`). */
  private fun fillCorner(source: View, recorded: Picture, canvas: Canvas, corner: Int, x0: Int, y0: Int, x1: Int, y1: Int) {
    if (x0 >= x1 || y0 >= y1) return
    val pixel = cornerPixel ?: Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888).also { cornerPixel = it }
    val pixelCanvas = cornerCanvas ?: Canvas(pixel).also { cornerCanvas = it }
    pixel.eraseColor(underlay)
    // The source's first or last whole pixel along each axis, as the capture draws it: the one whose center lies inside.
    val x = area.left + if (has(corner, LEFT)) ceil(sourceBounds.left - 0.5f) else ceil(sourceBounds.right - 0.5f) - 1f
    val y = area.top + if (has(corner, TOP)) ceil(sourceBounds.top - 0.5f) else ceil(sourceBounds.bottom - 0.5f) - 1f
    val save = pixelCanvas.save()
    pixelCanvas.translate(-x, -y)
    pixelCanvas.concat(sourceToHost)
    val drawn = replay(pixelCanvas, recorded, source)
    pixelCanvas.restoreToCount(save)
    if (!drawn) return
    stripPart.set(0, 0, 1, 1)
    stripTarget.set(x0.toFloat(), y0.toFloat(), x1.toFloat(), y1.toFloat())
    canvas.drawBitmap(pixel, stripPart, stripTarget, replace)
  }

  private var cornerPixel: Bitmap? = null
  private var cornerCanvas: Canvas? = null

  /**
   * Draws the source's last pixel column or row on `side` into a strip of one pixel by the capture's rows or columns.
   * Returns false when the software canvas cannot draw it.
   */
  private fun drawStrip(source: View, recorded: Picture, side: Int, columns: Int, rows: Int): Boolean {
    val index = SIDES.indexOf(side)
    val vertical = side == LEFT || side == RIGHT
    val width = if (vertical) 1 else columns
    val height = if (vertical) rows else 1
    var strip = strips[index]
    var canvas = stripCanvases[index]
    if (strip == null || canvas == null || strip.width != width || strip.height != height) {
      strip = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
      canvas = Canvas(strip)
      strips[index] = strip
      stripCanvases[index] = canvas
    }
    strip.eraseColor(underlay)
    val save = canvas.save()
    // One pixel across the edge, the capture's texels along it.
    if (vertical) {
      val x = area.left + if (side == LEFT) sourceBounds.left else sourceBounds.right - 1f
      canvas.translate(0f, padding.toFloat())
      canvas.scale(1f, 1f / scale)
      canvas.translate(-x, -area.top)
    } else {
      val y = area.top + if (side == TOP) sourceBounds.top else sourceBounds.bottom - 1f
      canvas.translate(padding.toFloat(), 0f)
      canvas.scale(1f / scale, 1f)
      canvas.translate(-area.left, -y)
    }
    canvas.concat(sourceToHost)
    val drawn = replay(canvas, recorded, source)
    canvas.restoreToCount(save)
    return drawn
  }

  /** Draws the part (`left`, `top`, `right`, `bottom`) of `side`'s strip stretched over the texels (`x0`, `y0`, `x1`, `y1`). */
  private fun stretch(canvas: Canvas, side: Int, left: Int, top: Int, right: Int, bottom: Int, x0: Int, y0: Int, x1: Int, y1: Int) {
    if (x0 >= x1 || y0 >= y1) return
    val strip = strips[SIDES.indexOf(side)] ?: return
    stripPart.set(left, top, right, bottom)
    stripTarget.set(x0.toFloat(), y0.toFloat(), x1.toFloat(), y1.toFloat())
    canvas.drawBitmap(strip, stripPart, stripTarget, replace)
  }

  private fun has(sides: Int, mask: Int): Boolean = sides and mask == mask

  private val sourceInHost = RectF()
  private val reachable = RectF()
  private val strips = arrayOfNulls<Bitmap>(4)
  private val stripCanvases = arrayOfNulls<Canvas>(4)
  private val stripPart = Rect()
  private val stripTarget = RectF()
  private val replace = Paint().apply { xfermode = PorterDuffXfermode(PorterDuff.Mode.SRC) }

  /** Pixels from the first texel of every level to [area]'s origin: the padding. */
  val origin: Float get() = padding * scale

  /** Pixels per texel of `level`: level 0 is the capture, and each level after it halves the one before. */
  fun texel(level: Int): Float = scale * (1 shl level)

  fun levelWidth(level: Int): Int = (bitmap?.width ?: 0) shr level

  fun levelHeight(level: Int): Int = (bitmap?.height ?: 0) shr level

  /**
   * The sigma in texels of `level` that shows as `sigma` pixels once the blurred texels are drawn: every halving
   * averaged pairs of finer texels, a variance of a quarter of the finer texel squared, and the draw magnifies the
   * texels bilinearly, a tent with a sixth of the texel squared.
   */
  fun texelSigma(sigma: Float, level: Int): Float = texelSigmaAt(sigma, level, scale)

  private fun texelSigmaAt(sigma: Float, level: Int, scale: Float): Float {
    val texel = scale * (1 shl level)
    var variance = sigma * sigma - texel * texel / 6f
    var finer = scale
    repeat(level) {
      variance -= 0.25f * finer * finer
      finer *= 2f
    }
    return sqrt(max(variance, 0f)) / texel
  }

  /**
   * The coarsest level that still gives `sigma` [MINIMUM_TEXEL_SIGMA] texels, or 0. A box blur costs per texel, so a
   * sigma of several texels blurs a level with a quarter or a sixteenth of them.
   */
  fun levelFor(sigma: Float): Int {
    var level = MAXIMUM_LEVEL
    while (level > 0 && texelSigma(sigma, level) < MINIMUM_TEXEL_SIGMA) level--
    return level
  }

  /** The capture at `level`, halved from the level before it when the capture changed since. */
  fun level(level: Int): Bitmap? {
    val base = bitmap ?: return null
    if (level == 0) return base
    val finer = level(level - 1) ?: return null
    val index = level - 1
    var current = levels[index]
    if (current != null && levelGenerations[index] == generation) return current
    val width = base.width shr level
    val height = base.height shr level
    var canvas = levelCanvases[index]
    if (current == null || canvas == null || current.width != width || current.height != height) {
      current = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
      canvas = Canvas(current)
      levels[index] = current
      levelCanvases[index] = canvas
    }
    // Bilinear sampling at exactly half the size reads each 2 x 2 block of the finer level at its center, which
    // averages it.
    halvedRect.set(0f, 0f, width.toFloat(), height.toFloat())
    canvas.drawBitmap(finer, null, halvedRect, halving)
    levelGenerations[index] = generation
    return current
  }

  private val levels = arrayOfNulls<Bitmap>(MAXIMUM_LEVEL)
  private val levelCanvases = arrayOfNulls<Canvas>(MAXIMUM_LEVEL)
  private val levelGenerations = IntArray(MAXIMUM_LEVEL) { -1 }
  private val halving = Paint(Paint.FILTER_BITMAP_FLAG).apply { xfermode = PorterDuffXfermode(PorterDuff.Mode.SRC) }
  private val halvedRect = RectF()

  companion object {
    /** How far, in pixels, the captured area reaches past what the members need, within the source. */
    private const val SLACK = 128f

    /** The captured area's edges lie on multiples of this many of the host's pixels. */
    private const val ANCHOR = 32f

    /** The coarsest level, a quarter of the capture's size. */
    private const val MAXIMUM_LEVEL = 2

    /** The least sigma, in texels, that a group blurs at: fewer would show the texels once magnified. */
    const val MINIMUM_TEXEL_SIGMA = 1.5f

    const val LEFT = 1
    const val TOP = 2
    const val RIGHT = 4
    const val BOTTOM = 8
    private val SIDES = intArrayOf(LEFT, TOP, RIGHT, BOTTOM)
  }
}
