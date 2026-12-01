package com.margelo.nitro.media

import androidx.annotation.OptIn
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.callSync
import com.margelo.nitro.renderer.AndroidHost
import com.margelo.nitro.renderer.NativeView
import com.margelo.nitro.renderer.ViewOperations
import com.margelo.nitro.renderer.ViewState

@OptIn(UnstableApi::class)
class HybridNativeVideoView
private constructor(
  private val container: VideoContainerView,
  override val nativeState: ViewState,
) : HybridNativeVideoViewSpec(), NativeView, ViewOperations by nativeState, VideoSurface {
  private var shownPlayer: ExoPlayer? = null

  init {
    nativeState.bind(this)
  }

  override var player: HybridMediaPlayerSpec? = null
    set(value) {
      if (field === value) return
      (field as? HybridMediaPlayer)?.detach(this)
      field = value
      val next = value as? HybridMediaPlayer
      if (next == null || !next.attach(this)) playerWasTaken()
    }

  override var contentFit = VideoContentFit.CONTAIN
    set(value) {
      field = value
      container.contentFit = value
    }

  override var onFirstFrameRender: Callback<() -> Unit>? = null

  override fun attachPicture(player: ExoPlayer) {
    if (shownPlayer === player) return
    shownPlayer = player
    player.setVideoSurfaceView(container.surfaceView)
  }

  override fun playerWasTaken() {
    shownPlayer?.clearVideoSurfaceView(container.surfaceView)
    shownPlayer = null
  }

  override fun videoSizeDidChange(size: VideoSize) {
    container.videoSize = size
  }

  override fun firstFrameDidRender() {
    val callback = onFirstFrameRender ?: return
    dispatchToJs { callback.callSync() }
  }

  companion object : HybridNativeVideoViewSpec.Companion {
    override fun constructor(): HybridNativeVideoView {
      val container = VideoContainerView(AndroidHost.context)
      return HybridNativeVideoView(container, ViewState(container))
    }
  }
}
