package com.margelo.nitro.renderer

import android.graphics.Bitmap
import com.margelo.nitro.core.createMainHandler
import kotlin.concurrent.thread

/**
 * Heap bitmaps that decodes pass through on their way into a graphics buffer. Allocating a fresh one for every
 * decode and releasing it afterwards cost a Pixel 10 Pro about 1.3 ms of CPU time per photo, so decodes reuse them
 * while images keep loading.
 */
internal object ScratchBitmaps {
  // Room for the photos of a screenful of list rows that decode at the same time.
  private const val MAXIMUM_BYTES = 32L * 1024 * 1024

  // A scrolling list mounts its images in bursts. This spans the gaps between them.
  private const val IDLE_MILLISECONDS = 500L

  private val idle = ArrayList<Bitmap>()
  private var idleBytes = 0L
  private val handler = createMainHandler()
  private val release = Runnable {
    val released = synchronized(idle) {
      idleBytes = 0
      ArrayList(idle).also { idle.clear() }
    }
    // Releasing a photo's pixels takes most of a millisecond, which the main thread should not spend.
    if (released.isNotEmpty()) thread(name = "NitroUI scratch bitmaps") { released.forEach(Bitmap::recycle) }
  }

  /** Takes the smallest idle bitmap that holds a [width] by [height] image, or allocates one. */
  fun take(width: Int, height: Int): Bitmap {
    val bytes = width.toLong() * height * 4
    val reused = synchronized(idle) {
      val bitmap = idle.filter { it.allocationByteCount >= bytes }.minByOrNull { it.allocationByteCount }
      if (bitmap != null) {
        idle.remove(bitmap)
        idleBytes -= bitmap.allocationByteCount
      }
      bitmap
    }
    return reused ?: Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
  }

  /** Hands over a bitmap whose pixels are no longer needed. It serves later decodes until decoding pauses. */
  fun put(bitmap: Bitmap) {
    // A decode can only reuse a mutable bitmap.
    val kept = bitmap.isMutable && synchronized(idle) {
      val fits = idleBytes + bitmap.allocationByteCount <= MAXIMUM_BYTES
      if (fits) {
        idle.add(bitmap)
        idleBytes += bitmap.allocationByteCount
      }
      fits
    }
    if (!kept) {
      bitmap.recycle()
      return
    }
    handler.removeCallbacks(release)
    handler.postDelayed(release, IDLE_MILLISECONDS)
  }
}
