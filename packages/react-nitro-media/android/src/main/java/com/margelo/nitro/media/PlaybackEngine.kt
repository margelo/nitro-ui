package com.margelo.nitro.media

import android.content.ComponentName
import android.content.pm.PackageManager
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import androidx.annotation.OptIn
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.PlaybackParameters
import androidx.media3.common.Player
import androidx.media3.common.Tracks
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.SeekParameters
import com.margelo.nitro.core.Promise
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.renderer.AndroidHost
import com.margelo.reactnitro.runtime.BuildConfig
import kotlin.math.roundToInt

/**
 * Drives one [ExoPlayer] for a [HybridMediaPlayer]. Every member runs on the main Looper,
 * which is also the JS Looper.
 *
 * State lives in plain properties. Changing one calls [stateDidChange], which publishes
 * the new [state] once per Looper turn, so related changes arrive together.
 */
@OptIn(UnstableApi::class)
internal class PlaybackEngine : AutoCloseable {
  private val context = AndroidHost.context
  private val audioAttributes = AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).build()
  val player: ExoPlayer =
    PreloadHub.buildPlayer(
      ExoPlayer.Builder(context)
        .setLooper(Looper.getMainLooper())
        .setAudioAttributes(audioAttributes, true)
        .setHandleAudioBecomingNoisy(true)
    )
  private val handler = Handler(Looper.getMainLooper())
  private val audioManager = context.getSystemService(AudioManager::class.java)

  /** The sources this player plays in order. [replace] sets a queue of one. */
  var queue: Array<MediaSource> = emptyArray()
    private set
  private var currentIndex = -1
  val source: MediaSource?
    get() = queue.getOrNull(currentIndex)
  var status = PlayerStatus.IDLE
    private set
  private var error: PlayerError? = null
  private var isBuffering = false
  private var isLive = false
  private var duration = 0.0
  var videoSize = VideoSize(0.0, 0.0)
    private set
  val isReleased: Boolean
    get() = status == PlayerStatus.RELEASED

  val stateListeners = ListenerSet<Pair<PlayerState, PlayerState>>()
  val timeListeners = ListenerSet<PlaybackTime>()
  val tracks = TrackCatalog(player)

  /** Runs after [release] tears the engine down. */
  var onRelease: (() -> Unit)? = null

  /** Paused because the app went to the background. Resumes when it returns. */
  private var resumesLater = false
  private var handlesAudioFocus = true
  private var duckingRequest: AudioFocusRequest? = null
  private val visibilityListener: (Boolean) -> Unit = { isInBackground ->
    if (!staysActiveInBackground) {
      if (isInBackground) pauseTemporarily() else resume()
    }
  }

  private var publishedState =
    PlayerState(
      PlayerStatus.IDLE,
      null,
      false,
      false,
      0.0,
      false,
      1.0,
      1.0,
      false,
      VideoSize(0.0, 0.0),
      -1.0,
      emptyArray(),
      null,
      emptyArray(),
      null,
      emptyArray(),
      false,
    )
  private var isPublishScheduled = false
  private val publish = Runnable { publishState() }
  private var pendingReady: Promise<Unit>? = null
  private var renderedVideoSize = VideoSize(0.0, 0.0)
  /** A preloaded source this engine took, freed when the engine moves on. */
  private var takenItem: MediaItem? = null
  private val tick =
    object : Runnable {
      override fun run() {
        if (isReleased || !player.isPlaying || timeListeners.isEmpty) return
        timeListeners.emit(time)
        handler.postDelayed(this, intervalMillis)
      }
    }

  private val listener =
    object : Player.Listener {
      override fun onPlaybackStateChanged(playbackState: Int) {
        when (playbackState) {
          Player.STATE_READY -> didBecomeReady()
          Player.STATE_ENDED -> didPlayToEnd()
          Player.STATE_BUFFERING -> if (status == PlayerStatus.ENDED) setStatus(PlayerStatus.READY)
        }
        updateBuffering()
      }

      override fun onPlayWhenReadyChanged(playWhenReady: Boolean, reason: Int) {
        updateDucking()
        updateBuffering()
        stateDidChange()
      }

      override fun onIsPlayingChanged(isPlaying: Boolean) = updateTicker()

      override fun onPlayerError(error: PlaybackException) {
        fail(PlayerError(error.errorCodeName, error.message ?: "Playback failed."))
      }


      override fun onTimelineChanged(timeline: androidx.media3.common.Timeline, reason: Int) = updateDuration()

      override fun onPositionDiscontinuity(
        oldPosition: Player.PositionInfo,
        newPosition: Player.PositionInfo,
        reason: Int,
      ) {
        if (reason == Player.DISCONTINUITY_REASON_SEEK) timeListeners.emit(time)
      }

      override fun onVideoSizeChanged(size: androidx.media3.common.VideoSize) {
        renderedVideoSize = VideoSize((size.width * size.pixelWidthHeightRatio).roundToInt().toDouble(), size.height.toDouble())
        updateVideoSize()
      }

      override fun onTracksChanged(tracks: Tracks) {
        this@PlaybackEngine.tracks.update(tracks)
        updateVideoSize()
      }
    }

  init {
    player.addListener(listener)
    // The video track turns on when a view shows the player, so audio-only use holds no video decoder.
    setVideoEnabled(false)
    timeListeners.onActiveChange = { updateTicker() }
    tracks.onChange = { stateDidChange() }
    AppVisibility.addListener(visibilityListener)
    RuntimeResources.register(this)
  }

  // State

  val state: PlayerState
    get() =
      PlayerState(
        status,
        error,
        isPlaying,
        isBuffering,
        duration,
        isLive,
        playbackRate,
        volume,
        muted,
        videoSize,
        currentIndex.toDouble(),
        tracks.audio,
        tracks.selectedAudio,
        tracks.subtitles,
        tracks.selectedSubtitle,
        tracks.video,
        false,
      )

  private val isPlaying: Boolean
    get() = player.playWhenReady && !isReleased

  /** Publishes the state on the next Looper turn, after every change made in this one. */
  fun stateDidChange() {
    if (isPublishScheduled) return
    isPublishScheduled = true
    handler.post(publish)
  }

  private fun publishState() {
    isPublishScheduled = false
    val next = state
    if (next == publishedState) return
    val previous = publishedState
    publishedState = next
    stateListeners.emit(next to previous)
  }

  // Settings

  var playbackRate = 1.0
    set(value) {
      if (field == value) return
      field = value
      applyPlaybackParameters()
      stateDidChange()
    }

  var preservesPitch = true
    set(value) {
      field = value
      applyPlaybackParameters()
    }

  var volume = 1.0
    set(value) {
      val clamped = value.coerceIn(0.0, 1.0)
      if (field == clamped) return
      field = clamped
      applyVolume()
      applyAudioFocus()
      stateDidChange()
    }

  var muted = false
    set(value) {
      if (field == value) return
      field = value
      applyVolume()
      applyAudioFocus()
      stateDidChange()
    }

  var loop = false
    set(value) {
      field = value
      player.repeatMode = if (value) Player.REPEAT_MODE_ONE else Player.REPEAT_MODE_OFF
    }

  var timeUpdateInterval = 0.25
    set(value) {
      field = value
      updateTicker()
    }

  var staysActiveInBackground = false

  var showNowPlayingNotification = false
    set(value) {
      field = value
      if (!value) NowPlaying.resign(this) else if (player.playWhenReady) NowPlaying.claim(this)
    }

  /** AirPlay is iOS only. Android routes audio through the system output switcher. */
  var allowsExternalPlayback = true

  /** In bits per second. `0` means no cap. */
  var preferredMaxBitrate = 0.0
    set(value) {
      field = value
      applyVideoLimits()
    }

  var preferredMaxResolution = VideoSize(0.0, 0.0)
    set(value) {
      field = value
      applyVideoLimits()
    }

  private fun applyVideoLimits() {
    val bitrate = if (preferredMaxBitrate > 0) preferredMaxBitrate.toInt() else Int.MAX_VALUE
    val width = if (preferredMaxResolution.width > 0) preferredMaxResolution.width.toInt() else Int.MAX_VALUE
    val height = if (preferredMaxResolution.height > 0) preferredMaxResolution.height.toInt() else Int.MAX_VALUE
    player.trackSelectionParameters =
      player.trackSelectionParameters.buildUpon().setMaxVideoBitrate(bitrate).setMaxVideoSize(width, height).build()
  }

  var audioMixingMode = AudioMixingMode.AUTO
    set(value) {
      field = value
      applyAudioFocus()
    }

  private val isAudible: Boolean
    get() = !muted && volume > 0

  /**
   * ExoPlayer requests audio focus, which pauses other apps, only for `doNotMix`
   * and audible `auto` players. `duckOthers` asks the system to lower other apps instead.
   */
  private fun applyAudioFocus() {
    val handles =
      when (audioMixingMode) {
        AudioMixingMode.DONOTMIX -> true
        AudioMixingMode.AUTO -> isAudible
        AudioMixingMode.MIXWITHOTHERS,
        AudioMixingMode.DUCKOTHERS -> false
      }
    if (handles != handlesAudioFocus) {
      handlesAudioFocus = handles
      player.setAudioAttributes(audioAttributes, handles)
    }
    updateDucking()
  }

  private fun updateDucking() {
    val wantsDucking =
      !isReleased && audioMixingMode == AudioMixingMode.DUCKOTHERS && isAudible && player.playWhenReady
    val current = duckingRequest
    if (wantsDucking && current == null) {
      val request =
        AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
          .setAudioAttributes(
            android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_MEDIA).build()
          )
          .build()
      audioManager.requestAudioFocus(request)
      duckingRequest = request
    } else if (!wantsDucking && current != null) {
      audioManager.abandonAudioFocusRequest(current)
      duckingRequest = null
    }
  }

  private val intervalMillis: Long
    get() = (timeUpdateInterval * 1000).toLong().coerceAtLeast(10)

  private fun applyPlaybackParameters() {
    val speed = playbackRate.toFloat()
    val pitch = if (preservesPitch) 1f else speed
    player.playbackParameters = PlaybackParameters(speed, pitch)
  }

  private fun applyVolume() {
    player.volume = if (muted) 0f else volume.toFloat()
  }

  /** Turns the video track on while a view shows the player. */
  fun setVideoEnabled(enabled: Boolean) {
    player.trackSelectionParameters =
      player.trackSelectionParameters.buildUpon().setTrackTypeDisabled(C.TRACK_TYPE_VIDEO, !enabled).build()
  }

  // Time

  val currentTime: Double
    get() = player.currentPosition.coerceAtLeast(0) / 1000.0

  val bufferedPosition: Double
    get() = player.bufferedPosition.coerceAtLeast(0) / 1000.0

  private val time: PlaybackTime
    get() = PlaybackTime(currentTime, bufferedPosition)

  // Queue

  fun replace(source: MediaSource?) = setQueue(if (source == null) emptyArray() else arrayOf(source), null)

  fun setQueue(queue: Array<MediaSource>, startIndex: Double?) {
    if (!isUsable()) return
    val start = if (queue.isEmpty()) -1 else checkedIndex(startIndex ?: 0.0, queue.size)
    this.queue = queue
    load(start)
  }

  fun skipTo(index: Double) {
    if (!isUsable()) return
    load(checkedIndex(index, queue.size))
  }

  /** Whether the media notification shows next and previous instead of seeking. */
  val hasQueue: Boolean
    get() = queue.size > 1

  val hasNext: Boolean
    get() = currentIndex + 1 < queue.size

  val hasPrevious: Boolean
    get() = currentIndex > 0

  fun next() {
    if (!isUsable() || currentIndex + 1 >= queue.size) return
    load(currentIndex + 1)
  }

  /** Seeks to the start when more than 3 seconds have played, like a media remote. Otherwise loads the previous source. */
  fun previous() {
    if (currentTime > 3 || currentIndex <= 0) {
      seekTo(0.0, null)
      return
    }
    if (!isUsable()) return
    load(currentIndex - 1)
  }

  private fun load(index: Int) {
    currentIndex = index
    loadSource(queue.getOrNull(index))
  }

  private fun checkedIndex(value: Double, count: Int): Int {
    require(value == Math.rint(value) && value >= 0 && value < count) {
      "Index $value is outside the queue of $count sources."
    }
    return value.toInt()
  }

  // Source

  private fun loadSource(source: MediaSource?) {
    pendingReady?.reject(IllegalStateException("The source was replaced before it finished loading."))
    pendingReady = null
    error = null
    duration = 0.0
    isLive = false
    renderedVideoSize = VideoSize(0.0, 0.0)
    updateVideoSize()
    stateDidChange()
    releaseTakenSource()
    if (source == null) {
      player.clearMediaItems()
      player.stop()
      setStatus(PlayerStatus.IDLE)
      return
    }
    if (Uri.parse(source.uri).scheme == null) {
      player.clearMediaItems()
      fail(PlayerError("invalidSource", "\"${source.uri}\" is not a valid URL."))
      return
    }
    val preloaded = PreloadHub.take(source)
    if (preloaded != null) takenItem = preloaded.mediaItem
    val mediaSource =
      try {
        preloaded ?: MediaSources.create(context, source)
      } catch (error: IllegalArgumentException) {
        player.clearMediaItems()
        fail(PlayerError("invalidSource", error.message ?: "The source is not valid."))
        return
      }
    val startMillis = ((source.startPosition ?: 0.0) * 1000).toLong().coerceAtLeast(0)
    setStatus(PlayerStatus.LOADING)
    player.setMediaSource(mediaSource, startMillis)
    player.prepare()
  }

  fun replaceAsync(source: MediaSource): Promise<Unit> {
    if (!isUsable()) return Promise.rejected(IllegalStateException("The player was released."))
    replace(source)
    val promise = Promise<Unit>()
    when (status) {
      PlayerStatus.READY,
      PlayerStatus.ENDED -> promise.resolve(Unit)
      PlayerStatus.ERROR -> promise.reject(IllegalStateException(error?.message ?: "The source failed to load."))
      PlayerStatus.IDLE,
      PlayerStatus.LOADING,
      PlayerStatus.RELEASED -> pendingReady = promise
    }
    return promise
  }

  private fun releaseTakenSource() {
    val item = takenItem ?: return
    takenItem = null
    PreloadHub.release(item)
  }

  private fun didBecomeReady() {
    updateDuration()
    if (status != PlayerStatus.LOADING && status != PlayerStatus.ENDED) return
    setStatus(PlayerStatus.READY)
    pendingReady?.resolve(Unit)
    pendingReady = null
  }

  private fun didPlayToEnd() {
    if (currentIndex + 1 < queue.size) {
      load(currentIndex + 1)
      return
    }
    // Media3 keeps playWhenReady at the end. Clearing it matches iOS, where play() starts over.
    player.playWhenReady = false
    setStatus(PlayerStatus.ENDED)
  }

  private fun updateDuration() {
    val live = player.isCurrentMediaItemLive
    val millis = player.duration
    val nextDuration = if (millis == C.TIME_UNSET || live) 0.0 else millis / 1000.0
    if (live == isLive && nextDuration == duration) return
    isLive = live
    duration = nextDuration
    stateDidChange()
  }

  /** The rendered size, or the size of the video track while no view shows the player. */
  private fun updateVideoSize() {
    val next = if (renderedVideoSize.width > 0) renderedVideoSize else videoTrackSize()
    if (next == videoSize) return
    videoSize = next
    stateDidChange()
  }

  private fun videoTrackSize(): VideoSize {
    for (group in player.currentTracks.groups) {
      if (group.type != C.TRACK_TYPE_VIDEO) continue
      for (index in 0 until group.length) {
        val format = group.getTrackFormat(index)
        if (format.width <= 0 || format.height <= 0) continue
        val width = (format.width * format.pixelWidthHeightRatio).roundToInt().toDouble()
        val height = format.height.toDouble()
        val rotated = format.rotationDegrees == 90 || format.rotationDegrees == 270
        return if (rotated) VideoSize(height, width) else VideoSize(width, height)
      }
    }
    return VideoSize(0.0, 0.0)
  }

  private fun fail(playerError: PlayerError) {
    error = playerError
    pendingReady?.reject(IllegalStateException(playerError.message))
    pendingReady = null
    player.playWhenReady = false
    setStatus(PlayerStatus.ERROR)
  }

  private fun setStatus(next: PlayerStatus) {
    if (status == next) return
    status = next
    updateBuffering()
    stateDidChange()
  }

  // Control

  fun play() {
    if (!isUsable()) return
    if (BuildConfig.DEBUG && showNowPlayingNotification) checkNowPlayingConfiguration()
    resumesLater = false
    if (player.playbackState == Player.STATE_ENDED) player.seekTo(0)
    player.play()
    if (showNowPlayingNotification) NowPlaying.claim(this)
  }

  fun pause() {
    if (!isUsable()) return
    resumesLater = false
    player.pause()
  }

  /** Pauses for the app going to the background, and resumes on [resume]. */
  private fun pauseTemporarily() {
    if (isReleased || !player.playWhenReady) return
    player.pause()
    resumesLater = true
  }

  /** Resumes after [pauseTemporarily], unless the user played or paused since. */
  private fun resume() {
    if (isReleased || !resumesLater) return
    resumesLater = false
    play()
  }

  private fun checkNowPlayingConfiguration() {
    val packageManager = context.packageManager
    try {
      packageManager.getServiceInfo(ComponentName(context, MediaPlaybackService::class.java), 0)
    } catch (_: PackageManager.NameNotFoundException) {
      throw IllegalStateException(
        "showNowPlayingNotification needs com.margelo.nitro.media.MediaPlaybackService in AndroidManifest.xml. " +
          "See the background playback guide in the media docs."
      )
    }
    if (Build.VERSION.SDK_INT >= 34) {
      val info = packageManager.getPackageInfo(context.packageName, PackageManager.GET_PERMISSIONS)
      val permission = "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK"
      check(info.requestedPermissions?.contains(permission) == true) {
        "showNowPlayingNotification needs the $permission permission in AndroidManifest.xml. " +
          "See the background playback guide in the media docs."
      }
    }
  }

  fun seekTo(seconds: Double, tolerance: Double?) {
    if (!isUsable()) return
    require(seconds.isFinite()) { "Cannot seek to $seconds seconds." }
    val toleranceMicros = ((tolerance ?: 0.0) * 1_000_000).toLong().coerceAtLeast(0)
    player.setSeekParameters(
      if (toleranceMicros == 0L) SeekParameters.EXACT else SeekParameters(toleranceMicros, toleranceMicros)
    )
    player.seekTo((seconds.coerceAtLeast(0.0) * 1000).toLong())
  }

  fun replay() {
    seekTo(0.0, null)
    play()
  }

  private fun updateBuffering() {
    val buffering =
      player.playbackState == Player.STATE_BUFFERING &&
        player.playWhenReady &&
        (status == PlayerStatus.LOADING || status == PlayerStatus.READY)
    if (buffering == isBuffering) return
    isBuffering = buffering
    stateDidChange()
  }

  private fun updateTicker() {
    handler.removeCallbacks(tick)
    if (!isReleased && player.isPlaying && !timeListeners.isEmpty) handler.postDelayed(tick, intervalMillis)
  }

  // Release

  fun release() {
    if (isReleased) return
    RuntimeResources.unregister(this)
    pendingReady?.reject(IllegalStateException("The player was released."))
    pendingReady = null
    handler.removeCallbacks(tick)
    handler.removeCallbacks(publish)
    resumesLater = false
    NowPlaying.resign(this)
    AppVisibility.removeListener(visibilityListener)
    status = PlayerStatus.RELEASED
    updateDucking()
    player.removeListener(listener)
    player.release()
    releaseTakenSource()
    isBuffering = false
    publishState()
    stateListeners.removeAll()
    timeListeners.removeAll()
    onRelease?.invoke()
    onRelease = null
  }

  /** The runtime is reloading: free decoders now instead of waiting for garbage collection. */
  override fun close() = release()

  /** Calls on a released player are programming mistakes. They throw in Debug builds and do nothing in Release. */
  private fun isUsable(): Boolean {
    if (!isReleased) return true
    check(!BuildConfig.DEBUG) { "This player was released and cannot be used again. Create a new player instead." }
    return false
  }
}
