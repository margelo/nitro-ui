package com.margelo.nitro.media

class HybridMediaPreloader private constructor() : HybridMediaPreloaderSpec() {
  private val keys = HashSet<String>()

  override fun preload(source: MediaSource, seconds: Double?) {
    val duration = seconds ?: 5.0
    require(duration.isFinite() && duration > 0) { "Cannot preload $duration seconds. Pass a positive number." }
    PreloadHub.preload(source, duration)
    keys.add(source.preloadKey)
  }

  override fun cancel(source: MediaSource) {
    val key = source.preloadKey
    if (keys.remove(key)) PreloadHub.cancel(key)
  }

  override fun cancelAll() {
    for (key in keys) PreloadHub.cancel(key)
    keys.clear()
  }

  override fun isPreloaded(source: MediaSource): Boolean {
    val key = source.preloadKey
    return keys.contains(key) && PreloadHub.isPreloaded(key)
  }

  companion object : HybridMediaPreloaderSpec.Companion {
    override fun constructor() = HybridMediaPreloader()
  }
}
