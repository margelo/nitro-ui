package com.margelo.nitro.renderer

import android.content.ComponentCallbacks2
import android.content.res.Configuration
import android.os.Handler
import android.os.Looper

/** What a shared decode is for: the loader's cache key and the size it was decoded at. */
internal data class ImageMemoryKey(val cacheKey: String, val target: ImageDecodeTarget?, val configuration: Configuration)

/**
 * Decoded images shared by every loader with the same cache key. The least recently used go
 * first once the decoded pixels pass [limit]. Main thread only, like the loaders and views.
 */
internal object ImageMemoryCache {
  private class Entry(val image: HybridImageSpec, val cost: Long)

  private val entries = LinkedHashMap<ImageMemoryKey, Entry>(64, 0.75f, true)
  private var total = 0L
  private var registered = false

  var limit: Long = minOf(Runtime.getRuntime().maxMemory() / 8, 100L * 1024 * 1024)
    set(value) {
      field = maxOf(0L, value)
      trim(field)
    }

  fun image(key: ImageMemoryKey): HybridImageSpec? = entries[key]?.image

  fun insert(image: HybridImageSpec, key: ImageMemoryKey) {
    register()
    val cost = image.memorySize
    // One image larger than a quarter of the cache would push out everything else.
    if (cost > limit / 4) return
    entries.put(key, Entry(image, cost))?.let { total -= it.cost }
    total += cost
    if (total > limit) trim(limit / 10 * 9)
  }

  var generation = 0L
    private set

  fun removeAll() {
    generation++
    entries.clear()
    total = 0
  }

  private fun trim(goal: Long) {
    val iterator = entries.values.iterator()
    while (total > goal && iterator.hasNext()) {
      total -= iterator.next().cost
      iterator.remove()
    }
  }

  /** Gives memory back when the system asks. */
  private fun register() {
    if (registered) return
    registered = true
    val main = Handler(Looper.getMainLooper())
    AndroidHost.context.applicationContext.registerComponentCallbacks(
      object : ComponentCallbacks2 {
        override fun onTrimMemory(level: Int) {
          main.post {
            if (level >= ComponentCallbacks2.TRIM_MEMORY_BACKGROUND) removeAll()
            else if (level >= ComponentCallbacks2.TRIM_MEMORY_UI_HIDDEN) trim(limit / 2)
          }
        }

        override fun onConfigurationChanged(newConfig: Configuration) = Unit

        @Deprecated("Deprecated in Java")
        override fun onLowMemory() {
          main.post { removeAll() }
        }
      }
    )
  }
}
