package com.margelo.nitro.renderer

import android.graphics.Bitmap
import androidx.annotation.Keep
import java.nio.ByteBuffer

@Keep
internal object ImagePixels {
  fun decode(data: RawPixelData): Bitmap {
    val width = ImageBitmaps.dimension(data.width)
    val height = ImageBitmaps.dimension(data.height)
    require(width.toDouble() == data.width && height.toDouble() == data.height) {
      "Raw image dimensions must be integers."
    }
    val offsets =
      when (data.pixelFormat) {
        PixelFormat.ARGB -> intArrayOf(1, 2, 3, 0, 4)
        PixelFormat.BGRA -> intArrayOf(2, 1, 0, 3, 4)
        PixelFormat.ABGR -> intArrayOf(3, 2, 1, 0, 4)
        PixelFormat.RGBA -> intArrayOf(0, 1, 2, 3, 4)
        PixelFormat.XRGB -> intArrayOf(1, 2, 3, -1, 4)
        PixelFormat.BGRX -> intArrayOf(2, 1, 0, -1, 4)
        PixelFormat.XBGR -> intArrayOf(3, 2, 1, -1, 4)
        PixelFormat.RGBX -> intArrayOf(0, 1, 2, -1, 4)
        PixelFormat.RGB -> intArrayOf(0, 1, 2, -1, 3)
        PixelFormat.BGR -> intArrayOf(2, 1, 0, -1, 3)
        PixelFormat.UNKNOWN -> throw IllegalArgumentException("Cannot decode unknown pixel format.")
      }
    val expected = width.toLong() * height * offsets[4]
    require(expected <= data.buffer.size) { "Raw pixel buffer is too small." }
    val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
    bitmap.setHasAlpha(offsets[3] >= 0)
    val buffer = data.buffer.getBuffer(false)
    importPixels(bitmap, buffer, offsets[0], offsets[1], offsets[2], offsets[3], offsets[4])
    return bitmap
  }

  @JvmStatic
  private external fun importPixels(
    bitmap: Bitmap,
    bytes: ByteBuffer,
    red: Int,
    green: Int,
    blue: Int,
    alpha: Int,
    pixelSize: Int,
  )
}
