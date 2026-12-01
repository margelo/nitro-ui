package com.margelo.nitro.media

import android.graphics.Bitmap
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.os.Build
import com.margelo.nitro.core.Promise
import com.margelo.nitro.renderer.AndroidHost
import com.margelo.nitro.renderer.HybridImage
import com.margelo.nitro.renderer.HybridImageSpec
import kotlin.math.min
import kotlin.math.roundToInt

class HybridVideoThumbnails private constructor() : HybridVideoThumbnailsSpec() {
  override fun generate(
    source: MediaSource,
    times: DoubleArray,
    options: ThumbnailOptions?,
  ): Promise<Array<HybridImageSpec>> {
    for (time in times) {
      require(time.isFinite() && time >= 0) { "Cannot generate a thumbnail at $time seconds. Pass times of 0 or more." }
    }
    if (source.drm != null) {
      return Promise.rejected(IllegalArgumentException("Thumbnails cannot read DRM protected sources."))
    }
    when (source.contentType) {
      MediaContentType.HLS,
      MediaContentType.DASH,
      MediaContentType.SMOOTHSTREAMING -> return Promise.rejected(IllegalArgumentException("Thumbnails need a progressive file, not a stream."))
      else -> Unit
    }
    val context = AndroidHost.context.applicationContext
    return Promise.async {
      val retriever = MediaMetadataRetriever()
      try {
        val uri = Uri.parse(source.uri)
        when (uri.scheme) {
          "http",
          "https" -> retriever.setDataSource(source.uri, source.headers ?: emptyMap())
          else -> retriever.setDataSource(context, uri)
        }
        val option =
          if (options?.exact == true) MediaMetadataRetriever.OPTION_CLOSEST else MediaMetadataRetriever.OPTION_CLOSEST_SYNC
        Array<HybridImageSpec>(times.size) { index ->
          val micros = (times[index] * 1_000_000).toLong()
          val frame =
            checkNotNull(retriever.frame(micros, option, options)) {
              "Could not read a frame at ${times[index]} seconds from ${source.uri}."
            }
          HybridImage(frame)
        }
      } finally {
        retriever.release()
      }
    }
  }

  private fun MediaMetadataRetriever.frame(micros: Long, option: Int, options: ThumbnailOptions?): Bitmap? {
    val maxWidth = options?.maxWidth
    val maxHeight = options?.maxHeight
    if (maxWidth == null && maxHeight == null) return getFrameAtTime(micros, option)
    val width = extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)?.toIntOrNull() ?: 0
    val height = extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)?.toIntOrNull() ?: 0
    if (width <= 0 || height <= 0) return getFrameAtTime(micros, option)
    val scale = min((maxWidth ?: width.toDouble()) / width, (maxHeight ?: height.toDouble()) / height).coerceAtMost(1.0)
    val targetWidth = (width * scale).roundToInt().coerceAtLeast(1)
    val targetHeight = (height * scale).roundToInt().coerceAtLeast(1)
    if (Build.VERSION.SDK_INT >= 27) return getScaledFrameAtTime(micros, option, targetWidth, targetHeight)
    val full = getFrameAtTime(micros, option) ?: return null
    return Bitmap.createScaledBitmap(full, targetWidth, targetHeight, true)
  }

  companion object : HybridVideoThumbnailsSpec.Companion {
    override fun constructor() = HybridVideoThumbnails()
  }
}
