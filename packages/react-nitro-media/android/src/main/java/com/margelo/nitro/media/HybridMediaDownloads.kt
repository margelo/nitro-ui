package com.margelo.nitro.media

import com.margelo.nitro.core.Callback

/** A view of the shared [DownloadStore]. Each instance has its own listeners. */
class HybridMediaDownloads private constructor() : HybridMediaDownloadsSpec() {
  private val changeListeners = ListenerSet<Unit>()

  init {
    DownloadStore.addObserver(this)
  }

  override val downloads: Array<Download>
    get() = DownloadStore.downloads

  override fun download(id: String, source: MediaSource, options: DownloadOptions?) =
    DownloadStore.download(id, source, options)

  override fun pause(id: String) = DownloadStore.pause(id)

  override fun resume(id: String) = DownloadStore.resume(id)

  override fun remove(id: String) = DownloadStore.remove(id)

  override fun getLocalSource(id: String): MediaSource? = DownloadStore.localSource(id)

  override fun addOnDownloadsChangedListener(listener: Callback<() -> Unit>): ListenerSubscription = changeListeners.add(listener)

  internal fun downloadsDidChange() = changeListeners.emit()

  companion object : HybridMediaDownloadsSpec.Companion {
    override fun constructor() = HybridMediaDownloads()
  }
}
