package com.margelo.nitro.renderer

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.RectF
import android.view.View
import java.lang.ref.WeakReference
import java.util.Arrays
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.roundToInt

internal class LegacyBackdropRenderer {
  private val transform = Matrix()
  private val previousTransform = Matrix()
  private val inverse = Matrix()
  private val paint = Paint(Paint.FILTER_BITMAP_FLAG)
  private val destination = RectF()
  private val sourceBounds = RectF()
  private var previousSource: WeakReference<BlurTargetGroup>? = null
  private var previousRevision = 0
  private var frame: Frame? = null

  fun clear(): Boolean {
    val hadOutput = frame?.hasOutput == true
    previousSource = null
    frame = null
    return hadOutput
  }

  fun update(source: BlurTargetGroup, blur: View, parameters: BackdropParameters) {
    if (!backdropTransform(source, blur, transform, inverse)) {
      if (clear()) blur.invalidate()
      return
    }
    val previous = frame
    if (previous?.parameters == parameters && previousSource?.get() === source &&
        previousRevision == source.drawingRevision && previousTransform == transform) {
      return
    }
    previousSource = WeakReference(source)
    previousRevision = source.drawingRevision
    previousTransform.set(transform)
    val next = if (previous?.parameters == parameters) previous else Frame(parameters)
    frame = next
    sourceBounds.set(0f, 0f, source.width.toFloat(), source.height.toFloat())
    if (transform.mapRect(sourceBounds)) {
      next.sourceBounds.set(sourceBounds)
    } else {
      next.sourceBounds.setEmpty()
    }
    val canvas = next.canvas
    next.capture.eraseColor(Color.TRANSPARENT)
    val save = canvas.save()
    try {
      canvas.translate(next.padding.toFloat(), next.padding.toFloat())
      canvas.scale(1f / next.scale, 1f / next.scale)
      canvas.concat(transform)
      source.draw(canvas)
    } catch (error: IllegalArgumentException) {
      // A software canvas cannot draw hardware-only bitmap resources.
      if (error.message?.contains("hardware bitmap", ignoreCase = true) != true) throw error
      if (previous?.hasOutput == true) blur.invalidate()
      next.hasOutput = false
      return
    } finally {
      canvas.restoreToCount(save)
    }
    next.applyBlur()
    blur.invalidate()
  }

  fun draw(canvas: Canvas, parameters: BackdropParameters) {
    val frame = frame ?: return
    if (!frame.hasOutput || frame.parameters != parameters) return
    val source = previousSource?.get() ?: return
    paint.alpha = (source.alpha * 255).roundToInt()
    val offset = frame.padding * frame.scale
    destination.set(-offset, -offset, frame.width * frame.scale - offset, frame.height * frame.scale - offset)
    canvas.drawBitmap(frame.output, null, destination, paint)
  }

  private class Frame(val parameters: BackdropParameters) {
    val scale = maxOf(2f, (maxOf(parameters.width, parameters.height) + parameters.maximumRadius * 4f) / 320f)
    val padding = ceil(parameters.maximumRadius * 2f / scale).toInt()
    val width = ceil(parameters.width / scale).toInt() + padding * 2
    val height = ceil(parameters.height / scale).toInt() + padding * 2
    val capture: Bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
    val output: Bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(capture)
    var hasOutput = false
    val sourceBounds = RectF()
    private val pixels = IntArray(width * height)
    private val vertical = parameters.axis == BlurAxis.VERTICAL
    private val gradient = if (vertical) height else width
    private val extent = if (vertical) parameters.height else parameters.width
    private val sigmas = FloatArray(gradient) { coordinate ->
      val fraction = ((coordinate + 0.5f - padding) * scale / extent).coerceIn(0f, 1f)
      val radius = parameters.start + (parameters.end - parameters.start) * fraction
      radius * 0.36f / scale
    }

    fun applyBlur() {
      capture.getPixels(pixels, 0, width, 0, 0, width, height)
      extendEdges()
      BackdropBoxBlur.filter(pixels, width, height, sigmas, vertical)
      output.setPixels(pixels, 0, width, 0, 0, width, height)
      hasOutput = true
    }

    private fun extendEdges() {
      if (sourceBounds.isEmpty) return
      // Only extend edges at or beyond the visible blur. Keep actual transparency inside it.
      val extendLeft = sourceBounds.left <= 0f
      val extendRight = sourceBounds.right >= parameters.width
      val extendTop = sourceBounds.top <= 0f
      val extendBottom = sourceBounds.bottom >= parameters.height
      val left = (ceil(sourceBounds.left / scale).toInt() + padding).coerceIn(0, width)
      val right = (floor(sourceBounds.right / scale).toInt() + padding).coerceIn(0, width)
      val top = (ceil(sourceBounds.top / scale).toInt() + padding).coerceIn(0, height)
      val bottom = (floor(sourceBounds.bottom / scale).toInt() + padding).coerceIn(0, height)
      if (left >= right || top >= bottom) return

      for (y in top until bottom) {
        val offset = y * width
        if (extendLeft) Arrays.fill(pixels, offset, offset + left, pixels[offset + left])
        if (extendRight) Arrays.fill(pixels, offset + right, offset + width, pixels[offset + right - 1])
      }
      val first = if (extendLeft) 0 else left
      val length = (if (extendRight) width else right) - first
      if (extendTop) {
        for (y in 0 until top) {
          System.arraycopy(pixels, top * width + first, pixels, y * width + first, length)
        }
      }
      if (extendBottom) {
        for (y in bottom until height) {
          System.arraycopy(pixels, (bottom - 1) * width + first, pixels, y * width + first, length)
        }
      }
    }
  }
}
