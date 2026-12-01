package com.margelo.nitro.media

import android.content.Context
import android.net.Uri
import androidx.annotation.OptIn
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.util.UnstableApi
import androidx.media3.database.StandaloneDatabaseProvider
import androidx.media3.datasource.DataSource
import androidx.media3.datasource.DefaultDataSource
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.datasource.cache.CacheDataSource
import androidx.media3.datasource.cache.LeastRecentlyUsedCacheEvictor
import androidx.media3.datasource.cache.SimpleCache
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import java.io.File
import androidx.media3.common.MediaMetadata as Media3Metadata
import androidx.media3.exoplayer.source.MediaSource as Media3Source

/** Identifies the media a source loads. Sources with the same key share preloaded and cached data. */
internal val MediaSource.preloadKey: String
  get() {
    val headers = (headers ?: emptyMap()).toSortedMap().map { (name, value) -> "$name=$value" }
    return (listOf(uri, (contentType ?: MediaContentType.AUTO).name) + headers).joinToString("\n")
  }

/** The shared disk cache for sources with `useCaching`. Created on first use. */
@OptIn(UnstableApi::class)
internal object MediaCacheStore {
  private const val MAX_BYTES = 512L * 1024 * 1024
  private var instance: SimpleCache? = null

  fun cache(context: Context): SimpleCache =
    instance
      ?: SimpleCache(
          File(context.cacheDir, "react-nitro-media"),
          LeastRecentlyUsedCacheEvictor(MAX_BYTES),
          StandaloneDatabaseProvider(context),
        )
        .also { instance = it }

  val size: Long
    get() = instance?.cacheSpace ?: 0L

  fun clear() {
    val cache = instance ?: return
    for (key in cache.keys.toList()) {
      // A locked span is being read by a player and stays.
      runCatching { cache.removeResource(key) }
    }
  }
}

/** Builds Media3 sources from React Nitro sources. */
@OptIn(UnstableApi::class)
internal object MediaSources {
  fun mediaItem(source: MediaSource): MediaItem {
    val builder =
      MediaItem.Builder()
        .setMediaId(source.preloadKey)
        .setUri(Uri.parse(source.uri))
        .setMimeType(mimeType(source.contentType))
        .setMediaMetadata(metadata(source.metadata))
    source.drm?.let { builder.setDrmConfiguration(drmConfiguration(it)) }
    return builder.build()
  }

  private fun drmConfiguration(drm: DrmConfig): MediaItem.DrmConfiguration {
    val scheme =
      when (drm.type) {
        DrmType.WIDEVINE -> C.WIDEVINE_UUID
        DrmType.CLEARKEY -> C.CLEARKEY_UUID
        DrmType.FAIRPLAY ->
          throw IllegalArgumentException("Android plays Widevine and ClearKey protected sources. FairPlay needs iOS.")
      }
    return MediaItem.DrmConfiguration.Builder(scheme)
      .setLicenseUri(drm.licenseServer)
      .setLicenseRequestHeaders(drm.headers ?: emptyMap())
      .setMultiSession(drm.multiSession ?: false)
      .build()
  }

  fun create(context: Context, source: MediaSource): Media3Source =
    DefaultMediaSourceFactory(dataSourceFactory(context, source)).createMediaSource(mediaItem(source))

  private fun dataSourceFactory(context: Context, source: MediaSource): DataSource.Factory {
    val http =
      DefaultHttpDataSource.Factory()
        .setAllowCrossProtocolRedirects(true)
        .setDefaultRequestProperties(source.headers ?: emptyMap())
    val upstream = DefaultDataSource.Factory(context, http)
    if (source.useCaching != true) return upstream
    return CacheDataSource.Factory()
      .setCache(MediaCacheStore.cache(context))
      .setUpstreamDataSourceFactory(upstream)
      .setFlags(CacheDataSource.FLAG_IGNORE_CACHE_ON_ERROR)
  }

  private fun metadata(metadata: MediaMetadata?): Media3Metadata {
    val builder = Media3Metadata.Builder()
    if (metadata == null) return builder.build()
    builder.setTitle(metadata.title).setArtist(metadata.artist).setAlbumTitle(metadata.albumTitle)
    metadata.artworkUri?.let { builder.setArtworkUri(Uri.parse(it)) }
    return builder.build()
  }

  private fun mimeType(contentType: MediaContentType?): String? =
    when (contentType ?: MediaContentType.AUTO) {
      MediaContentType.AUTO,
      MediaContentType.PROGRESSIVE -> null
      MediaContentType.HLS -> MimeTypes.APPLICATION_M3U8
      MediaContentType.DASH -> MimeTypes.APPLICATION_MPD
      MediaContentType.SMOOTHSTREAMING -> MimeTypes.APPLICATION_SS
    }
}
