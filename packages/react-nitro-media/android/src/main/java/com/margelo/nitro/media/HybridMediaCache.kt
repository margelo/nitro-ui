package com.margelo.nitro.media

class HybridMediaCache private constructor() : HybridMediaCacheSpec() {
  override val size: Double
    get() = MediaCacheStore.size.toDouble()

  override fun clear() = MediaCacheStore.clear()

  companion object : HybridMediaCacheSpec.Companion {
    override fun constructor() = HybridMediaCache()
  }
}
