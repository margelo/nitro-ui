package com.margelo.nitro.renderer

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ColorSpace
import android.graphics.Matrix
import android.graphics.drawable.Drawable
import androidx.exifinterface.media.ExifInterface
import java.io.File
import java.io.InputStream
import java.nio.ByteBuffer

internal object ImageDecoding {
  fun encoded(buffer: ByteBuffer): Bitmap = decode {
    val source = buffer.duplicate()
    ByteBufferInputStream(source)
  }

  fun file(path: String): Bitmap {
    val file = File(path)
    return decode { file.inputStream() }
  }

  private fun decode(open: () -> InputStream): Bitmap {
    val options = BitmapFactory.Options()
    options.inPreferredConfig = Bitmap.Config.ARGB_8888
    options.inPreferredColorSpace = ColorSpace.get(ColorSpace.Named.SRGB)
    val bitmap = open().use { stream -> BitmapFactory.decodeStream(stream, null, options) }
    requireNotNull(bitmap) { "The image bytes could not be decoded." }
    val hasExif =
      when (options.outMimeType) {
        "image/jpeg",
        "image/png",
        "image/webp",
        "image/heif",
        "image/heic" -> true
        else -> false
      }
    if (hasExif == false) return bitmap
    val orientation =
      open().use { stream ->
        val exif = ExifInterface(stream)
        exif.getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)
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

  fun resource(context: Context, name: String): Drawable {
    val resources = context.resources
    val id = resources.getIdentifier(name, "drawable", context.packageName)
    require(id != 0) { "No Android drawable named $name exists." }
    return resources.getDrawable(id, context.theme)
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
