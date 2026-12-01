package com.margelo.nitro.renderer

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ColorSpace
import android.graphics.Matrix
import android.graphics.drawable.Drawable
import android.util.TypedValue
import androidx.exifinterface.media.ExifInterface
import java.io.File
import java.io.InputStream
import java.nio.ByteBuffer

internal data class ImageDecodeTarget(val width: Int, val height: Int, val contain: Boolean)

internal object ImageDecoding {
  fun encoded(buffer: ByteBuffer, target: ImageDecodeTarget? = null): Bitmap = decode(target) {
    val source = buffer.duplicate()
    ByteBufferInputStream(source)
  }

  fun file(path: String, target: ImageDecodeTarget? = null): Bitmap {
    val file = File(path)
    return decode(target) { file.inputStream() }
  }

  fun bytes(bytes: ByteArray, target: ImageDecodeTarget? = null): Bitmap = decode(target) { bytes.inputStream() }

  private fun decode(target: ImageDecodeTarget? = null, open: () -> InputStream): Bitmap {
    val options = BitmapFactory.Options()
    options.inPreferredConfig = Bitmap.Config.ARGB_8888
    options.inPreferredColorSpace = ColorSpace.get(ColorSpace.Named.SRGB)
    val orientation: Int
    val bitmap: Bitmap
    if (target != null) {
      options.inJustDecodeBounds = true
      open().use { BitmapFactory.decodeStream(it, null, options) }
      require(options.outWidth > 0 && options.outHeight > 0) { "Invalid encoded image dimensions." }
      orientation = orientation(options.outMimeType, open)
      configureSampling(options, orientation, target)
      options.inJustDecodeBounds = false
      bitmap = decodeBitmap(options, open)
    } else {
      bitmap = decodeBitmap(options, open)
      orientation = orientation(options.outMimeType, open)
    }
    if (
      orientation == ExifInterface.ORIENTATION_NORMAL ||
        orientation == ExifInterface.ORIENTATION_UNDEFINED
    )
      return bitmap
    val matrix = Matrix()
    when (orientation) {
      ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> matrix.setScale(-1f, 1f)
      ExifInterface.ORIENTATION_ROTATE_180 -> matrix.setRotate(180f)
      ExifInterface.ORIENTATION_FLIP_VERTICAL -> matrix.setScale(1f, -1f)
      ExifInterface.ORIENTATION_TRANSPOSE -> {
        matrix.setRotate(90f)
        matrix.postScale(-1f, 1f)
      }
      ExifInterface.ORIENTATION_ROTATE_90 -> matrix.setRotate(90f)
      ExifInterface.ORIENTATION_TRANSVERSE -> {
        matrix.setRotate(270f)
        matrix.postScale(-1f, 1f)
      }
      ExifInterface.ORIENTATION_ROTATE_270 -> matrix.setRotate(270f)
    }
    return Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true)
  }

  private fun decodeBitmap(options: BitmapFactory.Options, open: () -> InputStream): Bitmap {
    val bitmap = open().use { BitmapFactory.decodeStream(it, null, options) }
    return requireNotNull(bitmap) { "The image bytes could not be decoded." }
  }

  private fun orientation(mimeType: String?, open: () -> InputStream): Int {
    when (mimeType) {
      "image/jpeg", "image/png", "image/webp", "image/heif", "image/heic" -> Unit
      else -> return ExifInterface.ORIENTATION_NORMAL
    }
    return open().use { stream ->
      val exif = ExifInterface(stream)
      exif.getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)
    }
  }

  private fun configureSampling(options: BitmapFactory.Options, orientation: Int, target: ImageDecodeTarget) {
    val swapsAxes = orientation in ExifInterface.ORIENTATION_TRANSPOSE..ExifInterface.ORIENTATION_ROTATE_270
    val width = if (swapsAxes) options.outHeight else options.outWidth
    val height = if (swapsAxes) options.outWidth else options.outHeight
    val widthRatioIsSmaller = target.width.toLong() * height < target.height.toLong() * width
    val useWidth = widthRatioIsSmaller == target.contain
    val source = if (useWidth) width else height
    val destination = if (useWidth) target.width else target.height
    if (destination >= source) return

    // Sample in the codec first, then scale the remaining fraction in the same decode.
    val sample = Integer.highestOneBit(source / destination)
    options.inSampleSize = sample
    options.inScaled = true
    options.inDensity = source
    options.inTargetDensity = destination * sample
  }

  fun resourceImage(context: Context, name: String, target: ImageDecodeTarget?): HybridImage {
    val resources = context.resources
    val id = resourceId(context, name)
    val value = TypedValue()
    resources.getValue(id, value, true)
    val path = value.string?.toString().orEmpty()
    val png = path.endsWith(".png") && !path.endsWith(".9.png")
    if (png || path.endsWith(".jpg") || path.endsWith(".jpeg") || path.endsWith(".webp")) {
      val bitmap = decode(target) { resources.openRawResource(id) }
      return HybridImage(bitmap)
    }
    val drawable = resources.getDrawable(id, context.theme)
    return HybridImage.fromResource(drawable, resources)
  }

  fun resource(context: Context, name: String): Drawable {
    val id = resourceId(context, name)
    return context.resources.getDrawable(id, context.theme)
  }

  private fun resourceId(context: Context, name: String): Int {
    val id = context.resources.getIdentifier(name, "drawable", context.packageName)
    require(id != 0) { "No Android drawable named $name exists." }
    return id
  }
}

private class ByteBufferInputStream(private val buffer: ByteBuffer) : InputStream() {
  override fun read(): Int {
    if (buffer.hasRemaining() == false) return -1
    val byte = buffer.get()
    return byte.toInt() and 255
  }

  override fun read(bytes: ByteArray, offset: Int, length: Int): Int {
    if (length == 0) return 0
    if (buffer.hasRemaining() == false) return -1
    val remaining = buffer.remaining()
    val count = minOf(length, remaining)
    buffer.get(bytes, offset, count)
    return count
  }

  override fun available() = buffer.remaining()
}
