package com.margelo.nitro.media

import androidx.annotation.OptIn
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.callSync
import java.lang.ref.WeakReference

/** A view that can show a [HybridMediaPlayer]'s picture. */
internal interface VideoSurface {
  /** Renders the player's picture into this view. */
  fun attachPicture(player: ExoPlayer)

  /** Another view took the player, or the player was released. Stop showing it. */
  fun playerWasTaken()

  fun videoSizeDidChange(size: VideoSize)

  fun firstFrameDidRender()

  fun cuesDidChange(cues: List<androidx.media3.common.text.Cue>)
}

@OptIn(UnstableApi::class)
class HybridMediaPlayer private constructor(
  internal val engine: PlaybackEngine,
) : HybridMediaPlayerSpec() {
  override val exoPlayer: ExoPlayer
    get() = engine.player

  /** The one view showing this player. Weak: views own their player, not the other way around. */
  private var surface: WeakReference<VideoSurface>? = null

  /** Media3 renders a new first frame after every seek. Views only hear about the first one per source. */
  private var firstFrameShown = false

  private val listener =
    object : Player.Listener {
      override fun onVideoSizeChanged(size: androidx.media3.common.VideoSize) {
        surface?.get()?.videoSizeDidChange(engine.videoSize)
      }

      override fun onRenderedFirstFrame() {
        if (firstFrameShown) return
        firstFrameShown = true
        surface?.get()?.firstFrameDidRender()
      }

      override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
        if (reason != Player.MEDIA_ITEM_TRANSITION_REASON_REPEAT) firstFrameShown = false
      }

      override fun onCues(cueGroup: androidx.media3.common.text.CueGroup) {
        surface?.get()?.cuesDidChange(cueGroup.cues)
      }
    }

  init {
    engine.player.addListener(listener)
    engine.onRelease = {
      surface?.get()?.playerWasTaken()
      surface = null
    }
  }

  // Source and control

  override val source: MediaSource?
    get() = engine.source

  override fun replace(source: MediaSource?) = engine.replace(source)

  override fun replaceAsync(source: MediaSource) = engine.replaceAsync(source)

  override val queue: Array<MediaSource>
    get() = engine.queue

  override fun setQueue(queue: Array<MediaSource>, startIndex: Double?) = engine.setQueue(queue, startIndex)

  override fun skipTo(index: Double) = engine.skipTo(index)

  override fun next() = engine.next()

  override fun previous() = engine.previous()

  override fun play() = engine.play()

  override fun pause() = engine.pause()

  override fun seekTo(seconds: Double, tolerance: Double?) = engine.seekTo(seconds, tolerance)

  override fun seekBy(seconds: Double) = engine.seekTo(engine.currentTime + seconds, null)

  override fun replay() = engine.replay()

  override fun release() = engine.release()

  // State and time

  override val state: PlayerState
    get() = engine.state

  override fun addOnStateChangedListener(listener: Callback<(state: PlayerState, previous: PlayerState) -> Unit>) =
    engine.stateListeners.add { (state, previous) -> dispatchToJs { listener.callSync(state, previous) } }

  override val currentTime: Double
    get() = engine.currentTime

  override val bufferedPosition: Double
    get() = engine.bufferedPosition

  override fun addOnTimeChangedListener(listener: Callback<(time: PlaybackTime) -> Unit>) =
    engine.timeListeners.add(listener)

  override var timeUpdateInterval: Double
    get() = engine.timeUpdateInterval
    set(value) {
      engine.timeUpdateInterval = value
    }

  // Settings

  override var playbackRate: Double
    get() = engine.playbackRate
    set(value) {
      engine.playbackRate = value
    }

  override var preservesPitch: Boolean
    get() = engine.preservesPitch
    set(value) {
      engine.preservesPitch = value
    }

  override var volume: Double
    get() = engine.volume
    set(value) {
      engine.volume = value
    }

  override var muted: Boolean
    get() = engine.muted
    set(value) {
      engine.muted = value
    }

  override var loop: Boolean
    get() = engine.loop
    set(value) {
      engine.loop = value
    }

  // Tracks

  override fun selectAudioTrack(id: String?) = engine.tracks.selectAudio(id)

  override fun selectSubtitleTrack(id: String?) = engine.tracks.selectSubtitle(id)

  override var preferredMaxBitrate: Double
    get() = engine.preferredMaxBitrate
    set(value) {
      engine.preferredMaxBitrate = value
    }

  override var preferredMaxResolution: VideoSize
    get() = engine.preferredMaxResolution
    set(value) {
      engine.preferredMaxResolution = value
    }

  override var allowsExternalPlayback: Boolean
    get() = engine.allowsExternalPlayback
    set(value) {
      engine.allowsExternalPlayback = value
    }

  // Background

  override var staysActiveInBackground: Boolean
    get() = engine.staysActiveInBackground
    set(value) {
      engine.staysActiveInBackground = value
    }

  override var showNowPlayingNotification: Boolean
    get() = engine.showNowPlayingNotification
    set(value) {
      engine.showNowPlayingNotification = value
    }

  override var audioMixingMode: AudioMixingMode
    get() = engine.audioMixingMode
    set(value) {
      engine.audioMixingMode = value
    }

  // Views

  /** Moves the picture to [view]. The previous view stops showing it. */
  internal fun attach(view: VideoSurface): Boolean {
    if (engine.isReleased) return false
    val current = surface?.get()
    if (current !== view) {
      current?.playerWasTaken()
      surface = WeakReference(view)
      firstFrameShown = false
    }
    engine.setVideoEnabled(true)
    view.attachPicture(engine.player)
    view.videoSizeDidChange(engine.videoSize)
    return true
  }

  internal fun detach(view: VideoSurface) {
    if (surface?.get() !== view) return
    surface = null
    if (!engine.isReleased) engine.setVideoEnabled(false)
  }

  companion object : HybridMediaPlayerSpec.Companion {
    override fun constructor() = HybridMediaPlayer(PlaybackEngine())
  }
}
