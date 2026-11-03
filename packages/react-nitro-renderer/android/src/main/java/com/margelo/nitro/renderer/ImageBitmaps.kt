package com.margelo.nitro.renderer

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.RectF
import java.io.File
import java.io.OutputStream
import kotlin.math.ceil
import kotlin.math.roundToInt

internal object ImageBitmaps {
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)

  fun dimension(value: Double): Int {
    val finite = value.isFinite()
    require(finite && value > 0 && value <= Int.MAX_VALUE) {
      "Image dimensions must be finite, positive pixel counts."
    }
    val rounded = ceil(value)
    return rounded.toInt()
  }

  fun resize(bitmap: Bitmap, width: Double, height: Double): Bitmap {
    val w = dimension(width)
    val h = dimension(height)
    return Bitmap.createScaledBitmap(bitmap, w, h, true)
  }

  fun rotate(bitmap: Bitmap, degrees: Double): Bitmap {
    val finite = degrees.isFinite()
    require(finite) { "Rotation must be finite." }
    val matrix = Matrix()
    val angle = (degrees % 360).toFloat()
    matrix.setRotate(angle)
    return Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true)
  }

  fun mirror(bitmap: Bitmap): Bitmap {
    val matrix = Matrix()
    matrix.setScale(-1f, 1f)
    return Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true)
  }

  fun crop(bitmap: Bitmap, startX: Double, startY: Double, endX: Double, endY: Double): Bitmap {
    val finiteStart = startX.isFinite() && startY.isFinite()
    val finiteEnd = endX.isFinite() && endY.isFinite()
    require(finiteStart && finiteEnd) { "Crop coordinates must be finite." }
    val x = startX.toInt()
    val y = startY.toInt()
    val w = dimension(endX - startX)
    val h = dimension(endY - startY)
    require(x >= 0 && y >= 0 && x.toLong() + w <= bitmap.width && y.toLong() + h <= bitmap.height) {
      "Crop lies outside the image."
    }
    return Bitmap.createBitmap(bitmap, x, y, w, h)
  }

  fun render(
    bitmap: Bitmap,
    overlay: Bitmap,
    x: Double,
    y: Double,
    width: Double,
    height: Double,
  ): Bitmap {
    val finite = x.isFinite() && y.isFinite() && width.isFinite() && height.isFinite()
    require(finite && width > 0 && height > 0) {
      "Image destination must have finite coordinates and positive dimensions."
    }
    val target = bitmap.copy(Bitmap.Config.ARGB_8888, true)
    val canvas = Canvas(target)
    val left = x.toFloat()
    val top = y.toFloat()
    val right = (x + width).toFloat()
    val bottom = (y + height).toFloat()
    val destination = RectF(left, top, right, bottom)
    canvas.drawBitmap(overlay, null, destination, paint)
    return target
  }

  fun encode(bitmap: Bitmap, format: ImageFormat, quality: Double?, output: OutputStream) {
    val requested = quality ?: 100.0
    val finite = requested.isFinite()
    require(finite && requested >= 0 && requested <= 100) {
      "Image quality must be between 0 and 100."
    }
    val nativeFormat =
      when (format) {
        ImageFormat.JPG -> Bitmap.CompressFormat.JPEG
        ImageFormat.PNG -> Bitmap.CompressFormat.PNG
        ImageFormat.HEIC ->
          throw UnsupportedOperationException("HEIC encoding is not supported on Android.")
      }
    val percentage = requested.roundToInt()
    val encoded = bitmap.compress(nativeFormat, percentage, output)
    check(encoded) { "Android could not encode the image." }
  }

  fun save(bitmap: Bitmap, path: String, format: ImageFormat, quality: Double?) {
    require(path.startsWith("file:") == false) { "Pass a filesystem path without file://." }
    val file = File(path)
    val parent = file.parentFile
    if (parent != null) {
      val created = parent.mkdirs()
      check(created || parent.isDirectory) { "Could not create the image directory." }
    }
    file.outputStream().use { output -> encode(bitmap, format, quality, output) }
  }
}
