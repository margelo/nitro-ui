package com.margelo.nitro.renderer

import android.os.Handler
import android.os.Looper
import com.margelo.nitro.networking.HybridFetchCancellation
import com.margelo.nitro.networking.downloadToFile
import java.io.File
import java.io.IOException
import java.net.URL
import java.util.UUID
import java.util.concurrent.CancellationException
import java.util.concurrent.Executors
import kotlinx.coroutines.runBlocking

/**
 * Remote image downloads, at most [maxConcurrent] at once. Images on screen ("shown") start in
 * the order they were asked for, ahead of every prefetch; prefetches take at most
 * [maxConcurrentPrefetches] of the slots. One download per key serves every loader waiting on
 * it. A download nobody waits on or prefetches any more leaves the queue, or stops if it
 * started. Main thread only, except the download itself.
 */
internal object ImageDownloads {
  sealed interface Result {
    /** The file in the disk cache. */
    class Cached(val file: File) : Result

    /** The bytes of a download that isn't cached. */
    class Bytes(val bytes: ByteArray) : Result
  }

  private class Download(
    val key: String,
    val url: URL,
    val headers: Map<String, String>?,
    val cacheKey: String?,
    val generation: Int,
  ) {
    val waiters = LinkedHashMap<Any, (kotlin.Result<Result>) -> Unit>()
    /** The prefetch tags that want it. */
    val tags = HashSet<String>()
    var started = false
    val cancellation = HybridFetchCancellation()

    val wanted: Boolean
      get() = waiters.isNotEmpty() || tags.isNotEmpty()
  }

  private val main = Handler(Looper.getMainLooper())
  private val executor = Executors.newCachedThreadPool { Thread(it, "NitroImageDownload") }
  private val downloads = HashMap<String, Download>()
  private val waiting = HashMap<Any, Download>()
  private val shown = ArrayDeque<Download>()
  private val prefetches = ArrayDeque<Download>()
  private val running = ArrayList<Download>()
  private val pendingLookups = mutableMapOf<Any, String>()

  var maxConcurrent: Int = Runtime.getRuntime().availableProcessors().coerceIn(1, 8)
    set(value) {
      field = maxOf(1, value)
      pump()
    }

  var maxConcurrentPrefetches: Int = 4
    set(value) {
      field = maxOf(0, value)
      pump()
    }

  private fun key(cacheKey: String?, generation: Int): String {
    if (cacheKey != null) return "cache:$generation:$cacheKey"
    return UUID.randomUUID().toString()
  }

  private fun parse(url: String): URL? =
    try {
      URL(url).takeIf { it.protocol == "http" || it.protocol == "https" }
    } catch (_: Exception) {
      null
    }

  /**
   * Downloads [image] for a view, into the disk cache under [cacheKey] when given, and calls
   * [done] on the main thread. Returns the token that [cancel] stops waiting with.
   */
  fun fetch(image: RemoteImage, cacheKey: String?, generation: Int, done: (kotlin.Result<Result>) -> Unit): Any {
    val token = Any()
    val key = key(cacheKey, generation)
    var download = downloads[key]
    if (download == null) {
      val url = parse(image.url)
      if (url == null) {
        main.post { done(kotlin.Result.failure(IllegalArgumentException("Invalid image URL."))) }
        return token
      }
      download = Download(key, url, image.headers, cacheKey, generation)
      downloads[key] = download
      shown.addLast(download)
    } else if (!download.started && prefetches.remove(download)) {
      // A view wants a queued prefetch: it goes ahead.
      shown.addLast(download)
    }
    download.waiters[token] = done
    waiting[token] = download
    pump()
    return token
  }

  /** Stops waiting: [fetch]'s callback for [token] isn't called. */
  fun cancel(token: Any) {
    val download = waiting.remove(token) ?: return
    download.waiters.remove(token)
    if (download.waiters.isNotEmpty()) return
    if (!download.started) {
      shown.remove(download)
      if (download.wanted) {
        // Still prefetched: back behind the images on screen.
        prefetches.addLast(download)
      } else if (downloads[download.key] === download) {
        downloads.remove(download.key)
      }
    } else if (!download.wanted) {
      if (downloads[download.key] === download) downloads.remove(download.key)
      download.cancellation.cancel()
    }
    pump()
  }

  /** Queues the images that aren't on disk, queued or downloading, behind those on screen. */
  fun prefetch(images: Array<CachedRemoteImage>, tag: String) {
    val diskGeneration = ImageDiskCache.generation
    val lookup = Any()
    pendingLookups[lookup] = tag
    executor.execute {
      // Off the main thread: whether each file exists.
      val missing = images.filter { !ImageDiskCache.file(it.cacheKey).isFile }
      main.post {
        val owner = pendingLookups.remove(lookup)
        if (owner == null || ImageDiskCache.generation != diskGeneration) return@post
        for (image in missing) queuePrefetch(image, tag, diskGeneration)
        pump()
      }
    }
  }

  private fun queuePrefetch(image: CachedRemoteImage, tag: String, diskGeneration: Int) {
    val key = key(image.cacheKey, diskGeneration)
    downloads[key]?.let {
      it.tags.add(tag)
      return
    }
    val url = parse(image.url) ?: return
    val download = Download(key, url, image.headers, image.cacheKey, diskGeneration)
    download.tags.add(tag)
    downloads[key] = download
    prefetches.addLast(download)
  }

  fun cancelPrefetch(tag: String) {
    pendingLookups.entries.removeAll { it.value == tag }
    val iterator = prefetches.iterator()
    while (iterator.hasNext()) {
      val download = iterator.next()
      if (!download.tags.remove(tag) || download.wanted) continue
      iterator.remove()
      if (downloads[download.key] === download) downloads.remove(download.key)
    }
    for (download in shown) download.tags.remove(tag)
    for (download in running) download.tags.remove(tag)
  }

  /** Calls [done] on the main thread with the cached file's path, downloaded first if missing. */
  fun file(image: CachedRemoteImage, done: (kotlin.Result<String>) -> Unit) {
    val generation = ImageDiskCache.generation
    ImageDiskCache.lookup(image.cacheKey) { cached ->
      if (cached != null) {
        done(kotlin.Result.success(cached.path))
        return@lookup
      }
      fetch(RemoteImage(image.url, image.headers), image.cacheKey, generation) { result ->
        done(
          result.mapCatching { downloaded ->
            when (downloaded) {
              is Result.Cached -> downloaded.file.path
              is Result.Bytes -> error("The download did not produce a cached file.")
            }
          }
        )
      }
    }
  }

  private fun pump() {
    while (running.size < maxConcurrent) {
      when {
        shown.isNotEmpty() -> start(shown.removeFirst())
        prefetches.isNotEmpty() && running.count { it.waiters.isEmpty() } < maxConcurrentPrefetches ->
          start(prefetches.removeFirst())
        else -> return
      }
    }
  }

  private fun start(download: Download) {
    running.add(download)
    download.started = true
    executor.execute {
      val result = runCatching { run(download) }
      main.post { finish(download, result) }
    }
  }

  private fun run(download: Download): Result {
    val key = download.cacheKey
    if (key != null) {
      if (download.generation != ImageDiskCache.generation) throw CancellationException("The image cache was cleared.")
      val cached = ImageDiskCache.lookupForDownload(key)
      if (cached != null) return Result.Cached(cached)
    }
    val temp = File.createTempFile("nitro-image-", null, AndroidHost.context.cacheDir)
    try {
      val url = download.url.toString()
      runBlocking { downloadToFile(url, download.headers, temp, download.cancellation) }
      if (temp.length() == 0L) throw IOException("The image is empty.")
      if (key != null) {
        val file = ImageDiskCache.adopt(temp, key, download.generation)
        return Result.Cached(file)
      }
      return Result.Bytes(temp.readBytes())
    } finally {
      temp.delete()
    }
  }

  private fun finish(download: Download, result: kotlin.Result<Result>) {
    running.remove(download)
    if (downloads[download.key] === download) downloads.remove(download.key)
    val waiters = download.waiters.toList()
    download.waiters.clear()
    download.tags.clear()
    for ((token, done) in waiters) {
      waiting.remove(token)
      done(result)
    }
    pump()
  }
}
