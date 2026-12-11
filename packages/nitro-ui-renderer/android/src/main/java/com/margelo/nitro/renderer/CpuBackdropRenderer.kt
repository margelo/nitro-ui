package com.margelo.nitro.renderer

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.RectF
import android.view.View
import java.lang.ref.WeakReference
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.roundToInt

/**
 * Captures the backdrop with a software canvas and blurs it on the UI thread before the frame draws. The
 * fallback where the GPU paths cannot run: a canvas without hardware acceleration, a layer chain that does not
 * fit into textures, a scaled or rotated blur view where layers would draw it, or [AndroidHost.disableLayerBlur].
 * Uniform blur views that are not scaled or rotated share one capture and blur instead, see [SharedCpuBackdrop].
 */
internal class CpuBackdropRenderer {
  private val transform = Matrix()
  private val previousTransform = Matrix()
  private val inverse = Matrix()
  private val paint = Paint(Paint.FILTER_BITMAP_FLAG)
  private val destination = RectF()
  private val sourceBounds = RectF()
  private var previousSource: WeakReference<BlurTargetGroup>? = null
  private var previousRevision = 0
  private var previousAlpha = 1f
  private var previousUnderlay = 0
  private var frame: CpuBlurFrame? = null

  /** Drops the output. Returns whether there was one. */
  fun clear(): Boolean {
    val hadOutput = frame?.hasOutput == true
    previousSource = null
    frame = null
    return hadOutput
  }

  /** Captures and blurs the source again when it changed. Returns whether the blur view must draw again. */
  fun update(source: BlurTargetGroup, blur: View, parameters: BackdropParameters): Boolean {
    if (!backdropTransform(source, blur, transform, inverse)) return clear()
    val previous = frame
    val alphaChanged = previousAlpha != source.alpha
    previousAlpha = source.alpha
    val underlay = source.underlayColor
    // Over an opaque underlay the source's opacity is part of the capture.
    if (previous?.parameters == parameters && previousSource?.get() === source && previousRevision == source.drawingRevision &&
        previousTransform == transform && previousUnderlay == underlay && !(underlay != 0 && alphaChanged)) {
      return alphaChanged
    }
    // Read before `next`, which can be the same frame, is changed.
    val hadOutput = previous?.hasOutput == true
    previousSource = WeakReference(source)
    previousRevision = source.drawingRevision
    previousTransform.set(transform)
    previousUnderlay = underlay
    val next = if (previous?.parameters == parameters) previous else CpuBlurFrame(parameters, CpuBlurFrame.scaleFor(parameters))
    frame = next
    sourceBounds.set(0f, 0f, source.width.toFloat(), source.height.toFloat())
    if (transform.mapRect(sourceBounds)) {
      next.sourceBounds.set(sourceBounds)
    } else {
      next.sourceBounds.setEmpty()
    }
    val canvas = next.canvas
    next.capture.eraseColor(underlay)
    next.opaque = underlay != 0
    val save = canvas.save()
    val drawn = try {
      canvas.translate(next.padding.toFloat(), next.padding.toFloat())
      canvas.scale(1f / next.scale, 1f / next.scale)
      canvas.concat(transform)
      drawCapture(canvas, source, next.opaque)
    } finally {
      canvas.restoreToCount(save)
    }
    if (!drawn) {
      next.hasOutput = false
      return hadOutput
    }
    next.applyBlur()
    return true
  }

  fun draw(canvas: Canvas, parameters: BackdropParameters) {
    val frame = frame ?: return
    if (!frame.hasOutput || frame.parameters != parameters) return
    val source = previousSource?.get() ?: return
    paint.alpha = if (frame.opaque) 255 else (source.alpha * 255).roundToInt()
    val offset = frame.padding * frame.scale
    destination.set(-offset, -offset, frame.width * frame.scale - offset, frame.height * frame.scale - offset)
    canvas.drawBitmap(frame.output, null, destination, paint)
  }
}

/**
 * The bitmaps of one CPU blur: the area of `parameters` plus the blur's reach, captured and blurred at `scale`
 * pixels per texel.
 */
internal class CpuBlurFrame(val parameters: BackdropParameters, val scale: Float) {
  private val downscale = backdropDownscale(parameters.maximumRadius)
  private val reach = 3f * backdropSigma(parameters.maximumRadius, downscale)
  val padding = ceil(reach / scale).toInt()
  val width = ceil(parameters.width / scale).toInt() + padding * 2
  val height = ceil(parameters.height / scale).toInt() + padding * 2
  val capture: Bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
  val output: Bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
  val canvas = Canvas(capture)
  var hasOutput = false
  /** Whether the capture starts from an opaque underlay and has the source's opacity applied already. */
  var opaque = false
  val sourceBounds = RectF()
  private val vertical = parameters.axis == BlurAxis.VERTICAL
  private val extent = if (vertical) parameters.height else parameters.width
  private val startSigma = backdropSigma(parameters.start, downscale)
  private val endSigma = backdropSigma(parameters.end, downscale)
  private val sigmas = FloatArray(if (vertical) height else width) { coordinate ->
    val fraction = ((coordinate + 0.5f - padding) * scale / extent).coerceIn(0f, 1f)
    (startSigma + (endSigma - startSigma) * fraction) / scale
  }

  /** Blurs the capture. The blur is shown over the first `visibleWidth` by `visibleHeight` pixels of the area. */
  fun applyBlur(visibleWidth: Float = parameters.width.toFloat(), visibleHeight: Float = parameters.height.toFloat()) {
    // Only extend edges at or beyond the visible blur. Keep actual transparency inside it.
    var sides = 0
    if (!sourceBounds.isEmpty) {
      if (sourceBounds.left <= 0f) sides = sides or 1
      if (sourceBounds.top <= 0f) sides = sides or 2
      if (sourceBounds.right >= visibleWidth) sides = sides or 4
      if (sourceBounds.bottom >= visibleHeight) sides = sides or 8
    }
    BackdropBoxBlur.filter(
      capture,
      output,
      sigmas,
      vertical,
      0,
      0,
      output.width,
      output.height,
      ceil(sourceBounds.left / scale).toInt() + padding,
      ceil(sourceBounds.top / scale).toInt() + padding,
      floor(sourceBounds.right / scale).toInt() + padding,
      floor(sourceBounds.bottom / scale).toInt() + padding,
      sides,
    )
    hasOutput = true
  }

  companion object {
    /** Pixels per texel for an area of `parameters`: at least 2, and few enough texels to blur in a few milliseconds. */
    fun scaleFor(parameters: BackdropParameters): Float = scaleFor(parameters.maximumRadius, parameters.width, parameters.height)

    fun scaleFor(radius: Float, width: Int, height: Int): Float {
      val reach = 3f * backdropSigma(radius, backdropDownscale(radius))
      return maxOf(2f, (maxOf(width, height) + reach * 2f) / 320f)
    }
  }
}

/**
 * Draws `source` into the software canvas of a CPU capture, with its opacity applied when the capture starts from an
 * opaque underlay. Returns false when the source holds something a software canvas cannot draw, such as a hardware
 * bitmap, a render node, a runtime shader or a shadow: that costs the blur for this capture and never the app.
 */
internal fun drawCapture(canvas: Canvas, source: View, opaque: Boolean): Boolean {
  if (opaque && source.alpha < 1f) {
    canvas.saveLayerAlpha(0f, 0f, source.width.toFloat(), source.height.toFloat(), (source.alpha * 255).roundToInt())
  }
  try {
    source.draw(canvas)
  } catch (error: IllegalArgumentException) {
    return false
  } catch (error: IllegalStateException) {
    return false
  } catch (error: UnsupportedOperationException) {
    return false
  }
  return true
}
