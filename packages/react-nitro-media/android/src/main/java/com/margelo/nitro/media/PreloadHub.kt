package com.margelo.nitro.media

import androidx.annotation.OptIn
import androidx.media3.common.MediaItem
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.preload.DefaultPreloadManager
import androidx.media3.exoplayer.source.preload.PreloadManagerListener
import androidx.media3.exoplayer.source.preload.TargetPreloadStatusControl
import com.margelo.nitro.renderer.AndroidHost
import androidx.media3.exoplayer.source.MediaSource as Media3Source

/**
 * Preloads the start of sources with a Media3 [DefaultPreloadManager]. Used only on the main Looper.
 *
 * A preloaded source can only play in a player built by the same preload manager
 * builder, so every playback engine builds its player through [buildPlayer].
 */
@OptIn(UnstableApi::class)
internal object PreloadHub {
  private class Entry(val item: MediaItem, val rank: Int, val durationMs: Long)

  private val entries = HashMap<String, Entry>()
  private val completed = HashSet<String>()
  private var nextRank = 0

  // Earlier requests load first. Ranks only grow, so the manager compares them as distances from 0.
  private val targetStatus =
    TargetPreloadStatusControl<Int, DefaultPreloadManager.PreloadStatus> { rank ->
      val entry = entries.values.firstOrNull { it.rank == rank }
      if (entry == null) DefaultPreloadManager.PreloadStatus.PRELOAD_STATUS_NOT_PRELOADED
      else DefaultPreloadManager.PreloadStatus.specifiedRangeLoaded(entry.durationMs)
    }

  private val builder by lazy {
    DefaultPreloadManager.Builder(AndroidHost.context.applicationContext, targetStatus)
  }

  private val manager by lazy {
    builder.build().also { manager ->
      manager.addListener(
        object : PreloadManagerListener {
          override fun onCompleted(mediaItem: MediaItem) {
            completed.add(mediaItem.mediaId)
          }
        }
      )
    }
  }

  fun buildPlayer(builder: ExoPlayer.Builder): ExoPlayer = this.builder.buildExoPlayer(builder)

  fun preload(source: MediaSource, seconds: Double) {
    val key = source.preloadKey
    if (entries.containsKey(key)) return
    val context = AndroidHost.context.applicationContext
    val mediaSource = MediaSources.create(context, source)
    val entry = Entry(mediaSource.mediaItem, nextRank++, (seconds * 1000).toLong())
    entries[key] = entry
    manager.add(mediaSource, entry.rank)
    manager.invalidate()
  }

  /**
   * Hands a preloaded source to a playback engine. The manager keeps it until
   * the engine moves on and calls [release].
   */
  fun take(source: MediaSource): Media3Source? {
    val key = source.preloadKey
    val entry = entries.remove(key) ?: return null
    completed.remove(key)
    return manager.getMediaSource(entry.item)
  }

  /** Frees a source that an engine took and no longer plays. */
  fun release(item: MediaItem) {
    manager.remove(item)
  }

  fun cancel(key: String) {
    val entry = entries.remove(key) ?: return
    completed.remove(key)
    manager.remove(entry.item)
  }

  fun isPreloaded(key: String) = entries.containsKey(key) && completed.contains(key)
}
