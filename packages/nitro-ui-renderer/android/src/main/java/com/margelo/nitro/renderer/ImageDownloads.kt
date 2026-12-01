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

/** Downloads by content key with a bounded number of active transfers. */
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
    var started = false
    val cancellation = HybridFetchCancellation()

  }

  private val main = Handler(Looper.getMainLooper())
  private val executor = Executors.newCachedThreadPool { Thread(it, "NitroImageDownload") }
  private val downloads = HashMap<String, Download>()
  private val waiting = HashMap<Any, Download>()
  private val shown = ArrayDeque<Download>()
  private val running = ArrayList<Download>()
  var maxConcurrent: Int = Runtime.getRuntime().availableProcessors().coerceIn(1, 8)
    set(value) {
      field = maxOf(1, value)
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
      if (downloads[download.key] === download) downloads.remove(download.key)
    } else {
      if (downloads[download.key] === download) downloads.remove(download.key)
      download.cancellation.cancel()
    }
    pump()
  }

  private fun pump() {
    while (running.size < maxConcurrent && shown.isNotEmpty()) start(shown.removeFirst())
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
    for ((token, done) in waiters) {
      waiting.remove(token)
      done(result)
    }
    pump()
  }
}
