package com.margelo.nitro.renderer

import android.os.Handler
import android.os.Looper
import com.margelo.nitro.core.Promise
import java.io.File
import java.io.IOException
import java.nio.ByteBuffer
import java.security.MessageDigest
import java.util.UUID
import java.util.concurrent.CancellationException
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

/**
 * Image files by cache key, named by its SHA-256, in the app's cache directory (which the system
 * may clear). Past [setLimit]'s bytes, the least recently used files go first; a hit marks a
 * file as used.
 */
internal object ImageDiskCache {
  private val main = Handler(Looper.getMainLooper())
  private val executor = Executors.newSingleThreadScheduledExecutor { Thread(it, "NitroImageDisk") }
  private val lock = Any()
  private var trimScheduled = false
  @Volatile private var clears = 0
  @Volatile private var limit = 256L * 1024 * 1024

  val directory: File by lazy { File(AndroidHost.context.cacheDir, "nitro-ui-images") }

  private fun ensureDirectory() {
    if (!directory.isDirectory && !directory.mkdirs() && !directory.isDirectory) {
      throw IOException("Could not create the image cache directory.")
    }
  }

  init {
    // Launch work comes first.
    trimSoon(10)
  }

  /** Changes with every [clear], so a download that started before one doesn't write its file. */
  val generation: Int
    get() = clears

  fun file(key: String): File {
    val digest = MessageDigest.getInstance("SHA-256").digest(key.toByteArray())
    val name = digest.joinToString("") { "%02x".format(it) }
    return File(directory, name)
  }

  /** Calls [done] on the main thread with [key]'s file, marked as just used, or null. */
  fun lookup(key: String, done: (File?) -> Unit) {
    executor.execute {
      val found = findFile(key)
      main.post { done(found) }
    }
  }

  /** A download rechecks the key after all previously queued writes and removals. */
  fun lookupForDownload(key: String): File? = executor.submit<File?> { findFile(key) }.get()

  private fun findFile(key: String): File? {
    val file = file(key)
    if (!file.isFile) return null
    file.setLastModified(System.currentTimeMillis())
    return file
  }

  /** Writes [bytes] as [key]'s file in the background. */
  fun store(bytes: ByteBuffer, key: String, generation: Int) {
    executor.execute {
      if (this.generation != generation) return@execute
      val target = file(key)
      val temp = File(directory, ".store-${UUID.randomUUID()}")
      try {
        ensureDirectory()
        temp.outputStream().channel.use { channel ->
          val data = bytes.duplicate()
          while (data.hasRemaining()) channel.write(data)
        }
        synchronized(lock) {
          if (this.generation == generation && temp.renameTo(target)) scheduleTrim()
        }
      } catch (_: IOException) {
      } finally {
        temp.delete()
      }
    }
  }

  fun adopt(temp: File, key: String, generation: Int): File = executor.submit<File> {
    if (this.generation != generation) throw CancellationException("The image cache was cleared.")
    ensureDirectory()
    val target = file(key)
    if (!target.exists()) {
      if (!temp.renameTo(target)) throw IOException("Could not save the image to the cache.")
      scheduleTrim()
    }
    target
  }.get()

  private fun scheduleTrim() {
    if (trimScheduled) return
    trimScheduled = true
    executor.schedule({
      trimScheduled = false
      trim()
    }, 1, TimeUnit.SECONDS)
  }

  fun remove(key: String) {
    executor.execute { file(key).delete() }
  }

  fun setLimit(bytes: Long) {
    limit = maxOf(0L, bytes)
    trimSoon(0)
  }

  fun clear(): Promise<Unit> {
    synchronized(lock) { clears++ }
    return Promise.parallel(executor) {
      if (!directory.exists()) return@parallel Unit
      val files = directory.listFiles() ?: throw IOException("Could not read the image cache directory.")
      for (file in files) {
        if (!file.delete() && file.exists()) throw IOException("Could not remove a cached image.")
      }
      Unit
    }
  }

  fun trimSoon(seconds: Long) {
    executor.schedule(Runnable { trim() }, seconds, TimeUnit.SECONDS)
  }

  /** On [executor]. Files in flight start with a dot and are skipped. */
  private fun trim() {
    val files = directory.listFiles { file -> file.isFile && !file.name.startsWith(".") } ?: return
    var total = files.sumOf { it.length() }
    if (total <= limit) return
    val goal = limit / 10 * 9
    for (file in files.sortedBy { it.lastModified() }) {
      if (total <= goal) break
      val size = file.length()
      if (file.delete()) total -= size
    }
  }
}
