package com.margelo.nitro.media

import android.content.ComponentName
import android.content.Context
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import androidx.annotation.OptIn
import androidx.media3.common.MediaItem
import androidx.media3.common.TrackSelectionParameters
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.cache.CacheDataSource
import androidx.media3.datasource.cache.NoOpCacheEvictor
import androidx.media3.datasource.cache.SimpleCache
import androidx.media3.exoplayer.DefaultRenderersFactory
import androidx.media3.exoplayer.offline.DefaultDownloadIndex
import androidx.media3.exoplayer.offline.DefaultDownloaderFactory
import androidx.media3.exoplayer.offline.DownloadHelper
import androidx.media3.exoplayer.offline.DownloadManager
import androidx.media3.exoplayer.offline.DownloadRequest
import androidx.media3.exoplayer.offline.DownloadService
import com.margelo.nitro.renderer.AndroidHost
import com.margelo.reactnitro.runtime.BuildConfig
import java.io.File
import java.io.IOException
import java.lang.ref.WeakReference
import org.json.JSONObject
import androidx.media3.exoplayer.offline.Download as Media3Download

/**
 * Owns every download of the app through one Media3 [DownloadManager], which
 * runs downloads in [MediaDownloadService] and keeps them in a database across
 * launches. Downloaded media lives in its own cache, which nothing evicts.
 * Used only on the main Looper.
 */
@OptIn(UnstableApi::class)
internal object DownloadStore {
  private const val STOP_REASON_PAUSED = 1
  private const val PROGRESS_INTERVAL_MS = 500L

  /** A download whose tracks are still loading, before the manager knows about it. */
  private class Preparing(val helper: DownloadHelper, val uri: String) {
    var isPaused = false
  }

  private var manager: DownloadManager? = null
  private var cache: SimpleCache? = null
  private val known = LinkedHashMap<String, Media3Download>()
  private val preparing = LinkedHashMap<String, Preparing>()
  /** Downloads that failed before the manager took them, such as a manifest that did not load. */
  private val failedEarly = LinkedHashMap<String, Download>()
  private val errors = HashMap<String, String>()
  private val removing = HashSet<String>()
  private val observers = ArrayList<WeakReference<HybridMediaDownloads>>()
  private val handler = Handler(Looper.getMainLooper())
  private var isTicking = false

  private fun directory(context: Context) = File(context.filesDir, "react-nitro-media-downloads")

  fun cache(context: Context): SimpleCache =
    cache
      ?: SimpleCache(directory(context), NoOpCacheEvictor(), MediaDatabase.provider(context)).also { cache = it }

  /** The download cache, once the app has downloaded anything. */
  fun cacheIfUsed(context: Context): SimpleCache? = cache ?: if (directory(context).exists()) cache(context) else null

  fun manager(context: Context): DownloadManager {
    manager?.let {
      return it
    }
    val appContext = context.applicationContext
    val downloadCache = cache(appContext)
    val created =
      DownloadManager(appContext, DefaultDownloadIndex(MediaDatabase.provider(appContext))) { request ->
        // Each download sends its own source's headers.
        val upstream = MediaSources.httpDataSourceFactory(SavedSource.parse(request.data).headers)
        DefaultDownloaderFactory(
            CacheDataSource.Factory().setCache(downloadCache).setUpstreamDataSourceFactory(upstream),
            Runnable::run,
          )
          .createDownloader(request)
      }
    created.addListener(
      object : DownloadManager.Listener {
        override fun onDownloadChanged(manager: DownloadManager, download: Media3Download, finalException: Exception?) {
          known[download.request.id] = download
          if (finalException != null) errors[download.request.id] = finalException.message ?: finalException.toString()
          else if (download.state != Media3Download.STATE_FAILED) errors.remove(download.request.id)
          updateTicking()
          changed()
        }

        override fun onDownloadRemoved(manager: DownloadManager, download: Media3Download) {
          known.remove(download.request.id)
          removing.remove(download.request.id)
          errors.remove(download.request.id)
          changed()
        }
      }
    )
    created.downloadIndex.getDownloads().use { cursor ->
      while (cursor.moveToNext()) known[cursor.download.request.id] = cursor.download
    }
    manager = created
    // Downloads left over from the last launch continue in the service. Android refuses this while the app is in the background.
    if (known.values.any { !it.isTerminalState }) {
      runCatching { DownloadService.start(appContext, MediaDownloadService::class.java) }
    }
    return created
  }

  /** The request of the completed download of [uri], if one exists. */
  fun completedRequest(uri: String): DownloadRequest? {
    val context = AndroidHost.context
    if (manager == null && !directory(context).exists()) return null
    manager(context)
    return known.values.firstOrNull { it.state == Media3Download.STATE_COMPLETED && it.request.uri.toString() == uri }?.request
  }

  // Observers

  fun addObserver(observer: HybridMediaDownloads) {
    observers.removeAll { it.get() == null }
    observers.add(WeakReference(observer))
  }

  private fun changed() {
    for (observer in observers.mapNotNull { it.get() }) observer.downloadsDidChange()
  }

  // Commands

  private val context: Context
    get() = AndroidHost.context.applicationContext

  val downloads: Array<Download>
    get() {
      manager(context)
      val managed =
        known.values
          .filter { it.state != Media3Download.STATE_REMOVING && it.request.id !in removing }
          .sortedBy { it.startTimeMs }
          .map(::toDownload)
      val early = preparing.map { (id, entry) -> waiting(id, entry) } + failedEarly.values
      return (managed + early).toTypedArray()
    }

  fun download(id: String, source: MediaSource, options: DownloadOptions?) {
    if (BuildConfig.DEBUG) checkConfiguration()
    val existing = manager(context).let { known[id] }
    val isFailed = existing?.state == Media3Download.STATE_FAILED || failedEarly.containsKey(id)
    require(isFailed || (existing == null && !preparing.containsKey(id)) || id in removing) {
      "A download with the ID \"$id\" already exists. Remove it first, or pick another ID."
    }
    require(source.drm == null) { "DRM protected sources cannot be downloaded yet." }
    val scheme = Uri.parse(source.uri).scheme?.lowercase()
    require(scheme == "https" || scheme == "http") {
      "\"${source.uri}\" is not a remote URL. Only http and https sources can be downloaded."
    }
    val maxBitrate = options?.maxBitrate
    require(maxBitrate == null || (maxBitrate.isFinite() && maxBitrate > 0)) {
      "Cannot download with a maximum bitrate of $maxBitrate. Pass a positive number."
    }
    failedEarly.remove(id)
    errors.remove(id)
    val item = MediaItem.Builder().setUri(Uri.parse(source.uri)).setMimeType(MediaSources.mimeType(source.contentType)).build()
    var parameters: TrackSelectionParameters = DownloadHelper.DEFAULT_TRACK_SELECTOR_PARAMETERS
    if (maxBitrate != null) parameters = parameters.buildUpon().setMaxVideoBitrate(maxBitrate.toInt()).build()
    val helper =
      DownloadHelper.Factory()
        .setDataSourceFactory(MediaSources.httpDataSourceFactory(source.headers))
        .setRenderersFactory(DefaultRenderersFactory(context))
        .setTrackSelectionParameters(parameters)
        .create(item)
    val entry = Preparing(helper, source.uri)
    preparing[id] = entry
    val data = SavedSource.from(source).toBytes()
    helper.prepare(
      object : DownloadHelper.Callback {
        override fun onPrepared(helper: DownloadHelper, tracksInfoAvailable: Boolean) {
          val request = helper.getDownloadRequest(id, data)
          helper.release()
          // Removed while its tracks loaded.
          if (preparing[id] !== entry) return
          preparing.remove(id)
          val stopReason = if (entry.isPaused) STOP_REASON_PAUSED else Media3Download.STOP_REASON_NONE
          DownloadService.sendAddDownload(context, MediaDownloadService::class.java, request, stopReason, false)
        }

        override fun onPrepareError(helper: DownloadHelper, error: IOException) {
          helper.release()
          if (preparing[id] !== entry) return
          preparing.remove(id)
          failedEarly[id] = Download(id, entry.uri, DownloadState.FAILED, 0.0, 0.0, error.message ?: "The source did not load.")
          changed()
        }
      }
    )
    changed()
  }

  fun pause(id: String) {
    preparing[id]?.let {
      it.isPaused = true
      changed()
      return
    }
    val download = known[id] ?: return
    if (download.isTerminalState) return
    DownloadService.sendSetStopReason(context, MediaDownloadService::class.java, id, STOP_REASON_PAUSED, false)
  }

  fun resume(id: String) {
    preparing[id]?.let {
      it.isPaused = false
      changed()
      return
    }
    val download = known[id] ?: return
    when (download.state) {
      // Adding a failed download again starts it over.
      Media3Download.STATE_FAILED ->
        DownloadService.sendAddDownload(context, MediaDownloadService::class.java, download.request, false)
      Media3Download.STATE_STOPPED ->
        DownloadService.sendSetStopReason(
          context,
          MediaDownloadService::class.java,
          id,
          Media3Download.STOP_REASON_NONE,
          false,
        )
      else -> Unit
    }
  }

  fun remove(id: String) {
    preparing.remove(id)?.let {
      it.helper.release()
      changed()
      return
    }
    if (failedEarly.remove(id) != null) {
      changed()
      return
    }
    if (!known.containsKey(id)) return
    removing.add(id)
    DownloadService.sendRemoveDownload(context, MediaDownloadService::class.java, id, false)
    changed()
  }

  fun localSource(id: String): MediaSource? {
    manager(context)
    val download = known[id]?.takeIf { it.state == Media3Download.STATE_COMPLETED && id !in removing } ?: return null
    val saved = SavedSource.parse(download.request.data)
    return MediaSource(download.request.uri.toString(), saved.headers, saved.contentType, null, saved.metadata, null, null)
  }

  // Progress

  /** The manager reports progress only through polling. */
  private fun updateTicking() {
    val isRunning = known.values.any { it.state == Media3Download.STATE_DOWNLOADING }
    if (isRunning && !isTicking) {
      isTicking = true
      handler.postDelayed(::tick, PROGRESS_INTERVAL_MS)
    }
  }

  private fun tick() {
    isTicking = false
    val current = manager?.currentDownloads ?: return
    for (download in current) known[download.request.id] = download
    changed()
    updateTicking()
  }

  private fun toDownload(download: Media3Download): Download {
    val id = download.request.id
    val state =
      when (download.state) {
        Media3Download.STATE_DOWNLOADING -> DownloadState.DOWNLOADING
        Media3Download.STATE_STOPPED -> DownloadState.PAUSED
        Media3Download.STATE_COMPLETED -> DownloadState.COMPLETED
        Media3Download.STATE_FAILED -> DownloadState.FAILED
        else -> DownloadState.QUEUED
      }
    val percent = download.percentDownloaded
    val progress =
      when {
        state == DownloadState.COMPLETED -> 1.0
        percent < 0 -> 0.0
        else -> (percent / 100.0).coerceIn(0.0, 1.0)
      }
    val error = if (state == DownloadState.FAILED) errors[id] ?: "The download failed." else null
    return Download(id, download.request.uri.toString(), state, progress, download.bytesDownloaded.toDouble(), error)
  }

  private fun waiting(id: String, entry: Preparing) =
    Download(id, entry.uri, if (entry.isPaused) DownloadState.PAUSED else DownloadState.QUEUED, 0.0, 0.0, null)

  private fun checkConfiguration() {
    val packageManager = context.packageManager
    try {
      packageManager.getServiceInfo(ComponentName(context, MediaDownloadService::class.java), 0)
    } catch (_: PackageManager.NameNotFoundException) {
      throw IllegalStateException(
        "MediaDownloads needs com.margelo.nitro.media.MediaDownloadService in AndroidManifest.xml. " +
          "See the downloads guide in the media docs."
      )
    }
    if (Build.VERSION.SDK_INT >= 34) {
      val info = packageManager.getPackageInfo(context.packageName, PackageManager.GET_PERMISSIONS)
      val permission = "android.permission.FOREGROUND_SERVICE_DATA_SYNC"
      check(info.requestedPermissions?.contains(permission) == true) {
        "MediaDownloads needs the $permission permission in AndroidManifest.xml. See the downloads guide in the media docs."
      }
    }
  }
}

/** The parts of a source that a download keeps in its request, to rebuild the source offline. */
private class SavedSource(
  val headers: Map<String, String>?,
  val contentType: MediaContentType?,
  val metadata: MediaMetadata?,
) {
  fun toBytes(): ByteArray {
    val json = JSONObject()
    headers?.let { json.put("headers", JSONObject(it)) }
    contentType?.let { json.put("contentType", it.name) }
    metadata?.let {
      json.put(
        "metadata",
        JSONObject().apply {
          putOpt("title", it.title)
          putOpt("artist", it.artist)
          putOpt("albumTitle", it.albumTitle)
          putOpt("artworkUri", it.artworkUri)
        },
      )
    }
    return json.toString().toByteArray()
  }

  companion object {
    fun from(source: MediaSource) = SavedSource(source.headers, source.contentType, source.metadata)

    fun parse(data: ByteArray?): SavedSource {
      if (data == null || data.isEmpty()) return SavedSource(null, null, null)
      val json = runCatching { JSONObject(String(data)) }.getOrNull() ?: return SavedSource(null, null, null)
      val headers =
        json.optJSONObject("headers")?.let { object_ -> object_.keys().asSequence().associateWith { object_.getString(it) } }
      val contentType = json.optString("contentType").takeIf { it.isNotEmpty() }?.let { name ->
        MediaContentType.entries.firstOrNull { it.name == name }
      }
      val metadata =
        json.optJSONObject("metadata")?.let {
          MediaMetadata(
            it.optString("title").ifEmpty { null },
            it.optString("artist").ifEmpty { null },
            it.optString("albumTitle").ifEmpty { null },
            it.optString("artworkUri").ifEmpty { null },
          )
        }
      return SavedSource(headers, contentType, metadata)
    }
  }
}
