package com.margelo.nitro.renderer

import android.os.Handler
import android.os.Looper
import com.margelo.nitro.core.Promise

class HybridImageCache : HybridImageCacheSpec() {
  companion object : HybridImageCacheSpec.Companion {
    private val main = Handler(Looper.getMainLooper())

    private fun onMain(action: () -> Unit) {
      if (Looper.myLooper() === main.looper) action() else main.post(action)
    }

    override fun configure(config: ImageCacheConfig) {
      fun integer(value: Double, minimum: Long, maximum: Long): Long {
        val result = value.toLong()
        require(value.isFinite() && value < Long.MAX_VALUE.toDouble() && result.toDouble() == value && result in minimum..maximum) {
          "The image cache limit must be an integer between $minimum and $maximum."
        }
        return result
      }
      val memory = config.maxMemoryBytes?.let { integer(it, 0, Long.MAX_VALUE) }
      val disk = config.maxDiskBytes?.let { integer(it, 0, Long.MAX_VALUE) }
      val downloads = config.maxConcurrentDownloads?.let { integer(it, 1, Int.MAX_VALUE.toLong()).toInt() }
      val prefetches = config.maxConcurrentPrefetches?.let { integer(it, 0, Int.MAX_VALUE.toLong()).toInt() }
      if (disk != null) ImageDiskCache.setLimit(disk)
      onMain {
        if (memory != null) ImageMemoryCache.limit = memory
        if (downloads != null) ImageDownloads.maxConcurrent = downloads
        if (prefetches != null) ImageDownloads.maxConcurrentPrefetches = prefetches
      }
    }

    override fun clearMemory() {
      onMain { ImageMemoryCache.removeAll() }
    }

    override fun clearDisk(): Promise<Unit> = ImageDiskCache.clear()

    override fun prefetch(images: Array<CachedRemoteImage>, tag: String) {
      onMain { ImageDownloads.prefetch(images, tag) }
    }

    override fun cancelPrefetch(tag: String) {
      onMain { ImageDownloads.cancelPrefetch(tag) }
    }

    override fun file(image: CachedRemoteImage): Promise<String> {
      val result = Promise<String>()
      onMain {
        ImageDownloads.file(image) { path ->
          path.fold(onSuccess = result::resolve, onFailure = result::reject)
        }
      }
      return result
    }
  }
}
