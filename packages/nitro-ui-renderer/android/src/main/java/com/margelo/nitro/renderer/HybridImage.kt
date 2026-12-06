package com.margelo.nitro.renderer

import android.content.res.Resources
import android.graphics.Bitmap
import android.graphics.drawable.Drawable
import android.util.Base64
import com.margelo.nitro.core.ArrayBuffer
import com.margelo.nitro.core.Promise
import java.io.ByteArrayOutputStream
import java.io.File

interface NativeImage {
  /** Heap pixels that can be read and drawn on any canvas. A hardware bitmap copies its pixels here on first use. */
  val bitmap: Bitmap

  /** Draws the image as it is stored. The drawable can hold a hardware bitmap, which only a hardware canvas draws. */
  fun makeDrawable(): Drawable
}

class HybridImage private constructor(private val content: ImageContent) :
  HybridImageSpec() {
  constructor(bitmap: Bitmap) : this(ImageContent.Pixels(bitmap))
  internal constructor(bitmap: Bitmap, targetDensity: Int) : this(ImageContent.Pixels(bitmap, targetDensity))

  override val bitmap: Bitmap
    get() = content.pixels()

  override fun makeDrawable(): Drawable = content.drawable()

  override val width = content.width.toDouble()
  override val height = content.height.toDouble()
  override val memorySize: Long
    get() = content.memorySize

  override fun toRawPixelData(allowGpu: Boolean?): RawPixelData {
    val bytes = bitmap.byteCount
    val buffer = ArrayBuffer.allocate(bytes)
    val destination = buffer.getBuffer(false)
    bitmap.copyPixelsToBuffer(destination)
    val format = if (bitmap.hasAlpha()) PixelFormat.RGBA else PixelFormat.RGBX
    return RawPixelData(buffer, bitmap.width.toDouble(), bitmap.height.toDouble(), format)
  }

  override fun toRawPixelDataAsync(allowGpu: Boolean?): Promise<RawPixelData> =
    Promise.parallel { toRawPixelData(allowGpu) }

  override fun toEncodedImageData(format: ImageFormat, quality: Double?): EncodedImageData {
    val output = ByteArrayOutputStream()
    ImageBitmaps.encode(bitmap, format, quality, output)
    val bytes = output.toByteArray()
    val buffer = ArrayBuffer.copy(bytes)
    return EncodedImageData(buffer, bitmap.width.toDouble(), bitmap.height.toDouble(), format)
  }

  override fun toEncodedImageDataAsync(
    format: ImageFormat,
    quality: Double?,
  ): Promise<EncodedImageData> = Promise.parallel { toEncodedImageData(format, quality) }

  override fun toBase64Async(format: ImageFormat, quality: Double?): Promise<String> =
    Promise.parallel {
      val output = ByteArrayOutputStream()
      ImageBitmaps.encode(bitmap, format, quality, output)
      val bytes = output.toByteArray()
      Base64.encodeToString(bytes, Base64.NO_WRAP)
    }

  override fun resize(width: Double, height: Double): HybridImageSpec {
    val resized = ImageBitmaps.resize(bitmap, width, height)
    return HybridImage(resized)
  }

  override fun resizeAsync(width: Double, height: Double): Promise<HybridImageSpec> =
    Promise.parallel { resize(width, height) }

  override fun rotate(degrees: Double, allowFastFlagRotation: Boolean?): HybridImageSpec {
    val rotated = ImageBitmaps.rotate(bitmap, degrees)
    return HybridImage(rotated)
  }

  override fun rotateAsync(
    degrees: Double,
    allowFastFlagRotation: Boolean?,
  ): Promise<HybridImageSpec> = Promise.parallel { rotate(degrees, allowFastFlagRotation) }

  override fun crop(startX: Double, startY: Double, endX: Double, endY: Double): HybridImageSpec {
    val cropped = ImageBitmaps.crop(bitmap, startX, startY, endX, endY)
    return HybridImage(cropped)
  }

  override fun cropAsync(
    startX: Double,
    startY: Double,
    endX: Double,
    endY: Double,
  ): Promise<HybridImageSpec> = Promise.parallel { crop(startX, startY, endX, endY) }

  override fun mirrorHorizontally(): HybridImageSpec {
    val mirrored = ImageBitmaps.mirror(bitmap)
    return HybridImage(mirrored)
  }

  override fun mirrorHorizontallyAsync(): Promise<HybridImageSpec> =
    Promise.parallel { mirrorHorizontally() }

  override fun saveToFileAsync(path: String, format: ImageFormat, quality: Double?): Promise<Unit> =
    Promise.parallel { ImageBitmaps.save(bitmap, path, format, quality) }

  override fun saveToTemporaryFileAsync(format: ImageFormat, quality: Double?): Promise<String> {
    val directory = AndroidHost.context.cacheDir
    return Promise.parallel {
      val suffix =
        when (format) {
          ImageFormat.JPG -> ".jpg"
          ImageFormat.PNG -> ".png"
          ImageFormat.HEIC ->
            throw UnsupportedOperationException("HEIC encoding is not supported on Android.")
        }
      val file = File.createTempFile("nitro-ui-", suffix, directory)
      val path = file.absolutePath
      ImageBitmaps.save(bitmap, path, format, quality)
      path
    }
  }

  override fun renderInto(
    image: HybridImageSpec,
    x: Double,
    y: Double,
    width: Double,
    height: Double,
  ): HybridImageSpec {
    val rendered = ImageBitmaps.render(bitmap, image.bitmap, x, y, width, height)
    return HybridImage(rendered)
  }

  override fun renderIntoAsync(
    image: HybridImageSpec,
    x: Double,
    y: Double,
    width: Double,
    height: Double,
  ): Promise<HybridImageSpec> = Promise.parallel { renderInto(image, x, y, width, height) }

  companion object : HybridImageSpec.Companion {
    fun fromResource(drawable: Drawable, resources: Resources): HybridImage {
      val content = ImageContent.Resource(drawable, resources)
      return HybridImage(content)
    }
  }
}
