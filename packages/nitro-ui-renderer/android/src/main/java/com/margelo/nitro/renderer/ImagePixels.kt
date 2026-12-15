package com.margelo.nitro.renderer

import android.graphics.Bitmap
import android.hardware.HardwareBuffer
import android.os.Build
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

  // A graphics buffer takes a file descriptor. An icon's few kilobytes do not repay that, and from this size up
  // memory runs out long before file descriptors do.
  private const val MINIMUM_BUFFER_PIXELS = 128 * 128

  /**
   * Copies the pixels of an image that is only drawn into a graphics buffer, which the GPU samples directly. Heap
   * pixels are otherwise held next to the texture the renderer uploads from them. Image views ask for this with
   * `androidEnableHardwareBitmap`. Returns null when the image stays on the heap: before Android 10, for small
   * images, and when no buffer can be allocated.
   */
  fun inGraphicsBuffer(bitmap: Bitmap): Bitmap? {
    if (!fitsGraphicsBuffer(bitmap.width.toLong(), bitmap.height.toLong())) return null
    if (bitmap.config != Bitmap.Config.ARGB_8888) return null
    // Decoding with Bitmap.Config.HARDWARE also ends in a graphics buffer, but the platform fills those through one
    // thread and waits for the GPU after every image. Photos mounted 26% slower that way on a Pixel 8.
    val buffer = copyToGraphicsBuffer(bitmap, !bitmap.hasAlpha()) ?: return null
    return buffer.use { Bitmap.wrapHardwareBuffer(it, bitmap.colorSpace) }
  }

  /** Whether an image of this size can move into a graphics buffer. */
  fun fitsGraphicsBuffer(width: Long, height: Long): Boolean {
    // Bitmap.wrapHardwareBuffer needs Android 10.
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return false
    return width * height >= MINIMUM_BUFFER_PIXELS
  }

  @JvmStatic
  private external fun copyToGraphicsBuffer(bitmap: Bitmap, opaque: Boolean): HardwareBuffer?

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
