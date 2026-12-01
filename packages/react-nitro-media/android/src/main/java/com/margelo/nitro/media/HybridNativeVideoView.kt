package com.margelo.nitro.media

import android.app.PictureInPictureParams
import android.graphics.Color
import android.graphics.Rect
import android.os.Build
import android.util.Rational
import android.view.View
import android.view.ViewGroup
import androidx.activity.OnBackPressedCallback
import androidx.annotation.OptIn
import androidx.core.app.PictureInPictureModeChangedInfo
import androidx.core.util.Consumer
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.fragment.app.FragmentActivity
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.callSync
import com.margelo.nitro.renderer.AndroidHost
import com.margelo.nitro.renderer.NativeView
import com.margelo.nitro.renderer.ViewOperations
import com.margelo.nitro.renderer.ViewState
import com.margelo.reactnitro.runtime.BuildConfig

@OptIn(UnstableApi::class)
class HybridNativeVideoView
private constructor(
  private val container: VideoContainerView,
  override val nativeState: ViewState,
) : HybridNativeVideoViewSpec(), NativeView, ViewOperations by nativeState, VideoSurface {
  private var shownPlayer: ExoPlayer? = null

  /** Shows the picture over the whole window during full screen and picture in picture. */
  private var overlay: VideoContainerView? = null

  init {
    nativeState.bind(this)
    // The activity keeps its listeners, so only a view on screen listens. Otherwise every
    // unmounted VideoView, its screen and its player would stay reachable from the activity.
    container.addOnAttachStateChangeListener(
      object : View.OnAttachStateChangeListener {
        override fun onViewAttachedToWindow(view: View) = updatePictureInPictureRegistration(isAttached = true)

        // isAttachedToWindow is still true while this runs.
        override fun onViewDetachedFromWindow(view: View) = updatePictureInPictureRegistration(isAttached = false)
      }
    )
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
      overlay?.contentFit = value
    }

  override var onFirstFrameRender: Callback<() -> Unit>? = null

  override fun attachPicture(player: ExoPlayer) {
    if (shownPlayer === player) return
    shownPlayer?.removeListener(playingListener)
    shownPlayer = player
    player.addListener(playingListener)
    player.setVideoSurfaceView((overlay ?: container).surfaceView)
    updateAutoEnter()
  }

  override fun playerWasTaken() {
    val player = shownPlayer ?: return
    player.removeListener(playingListener)
    player.clearVideoSurfaceView((overlay ?: container).surfaceView)
    shownPlayer = null
    updateAutoEnter()
  }

  override fun videoSizeDidChange(size: VideoSize) {
    container.videoSize = size
    overlay?.videoSize = size
  }

  override fun firstFrameDidRender() = call(onFirstFrameRender)

  override fun cuesDidChange(cues: List<androidx.media3.common.text.Cue>) {
    (overlay ?: container).subtitleView.setCues(cues)
  }

  private fun call(callback: Callback<() -> Unit>?) {
    if (callback != null) dispatchToJs { callback.callSync() }
  }

  // Overlay

  private fun showOverlay(activity: FragmentActivity) {
    if (overlay != null) return
    val next =
      VideoContainerView(activity).apply {
        setBackgroundColor(Color.BLACK)
        contentFit = this@HybridNativeVideoView.contentFit
        videoSize = container.videoSize
      }
    (activity.window.decorView as ViewGroup).addView(
      next,
      ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT),
    )
    shownPlayer?.let {
      it.clearVideoSurfaceView(container.surfaceView)
      it.setVideoSurfaceView(next.surfaceView)
    }
    overlay = next
  }

  private fun hideOverlay() {
    if (isFullscreen || isPictureInPictureActive) return
    val current = overlay ?: return
    overlay = null
    shownPlayer?.let {
      it.clearVideoSurfaceView(current.surfaceView)
      it.setVideoSurfaceView(container.surfaceView)
    }
    (current.parent as? ViewGroup)?.removeView(current)
  }

  // Full screen

  override var isFullscreen = false
    private set

  override var onFullscreenEnter: Callback<() -> Unit>? = null
  override var onFullscreenExit: Callback<() -> Unit>? = null
  private var backCallback: OnBackPressedCallback? = null

  override fun enterFullscreen() {
    if (isFullscreen) return
    check(shownPlayer != null) { "The VideoView has no player to show full screen." }
    val activity = AndroidHost.activity
    isFullscreen = true
    showOverlay(activity)
    val insets = WindowCompat.getInsetsController(activity.window, activity.window.decorView)
    insets.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    insets.hide(WindowInsetsCompat.Type.systemBars())
    val callback =
      object : OnBackPressedCallback(true) {
        override fun handleOnBackPressed() = exitFullscreen()
      }
    activity.onBackPressedDispatcher.addCallback(callback)
    backCallback = callback
    call(onFullscreenEnter)
  }

  override fun exitFullscreen() {
    if (!isFullscreen) return
    isFullscreen = false
    backCallback?.remove()
    backCallback = null
    runCatching { AndroidHost.activity }.getOrNull()?.let { activity ->
      WindowCompat.getInsetsController(activity.window, activity.window.decorView)
        .show(WindowInsetsCompat.Type.systemBars())
    }
    hideOverlay()
    call(onFullscreenExit)
  }

  // Picture in picture

  override var allowsPictureInPicture = false
    set(value) {
      if (field == value) return
      field = value
      updatePictureInPictureRegistration()
    }

  override var startsPictureInPictureAutomatically = false
    set(value) {
      field = value
      updateAutoEnter()
    }

  override var isPictureInPictureActive = false
    private set

  override var onPictureInPictureStart: Callback<() -> Unit>? = null
  override var onPictureInPictureStop: Callback<() -> Unit>? = null

  /** This view asked for picture in picture, so it shows its video in the window. */
  private var requestedPictureInPicture = false
  private var registeredActivity: FragmentActivity? = null

  private val pictureInPictureListener =
    Consumer<PictureInPictureModeChangedInfo> { info ->
      if (info.isInPictureInPictureMode) {
        if (!requestedPictureInPicture && !(startsPictureInPictureAutomatically && shownPlayer?.isPlaying == true)) {
          return@Consumer
        }
        requestedPictureInPicture = false
        isPictureInPictureActive = true
        registeredActivity?.let(::showOverlay)
        call(onPictureInPictureStart)
      } else if (isPictureInPictureActive) {
        isPictureInPictureActive = false
        hideOverlay()
        call(onPictureInPictureStop)
      }
    }

  private val playingListener =
    object : Player.Listener {
      override fun onIsPlayingChanged(isPlaying: Boolean) = updateAutoEnter()

      override fun onVideoSizeChanged(videoSize: androidx.media3.common.VideoSize) = updateAutoEnter()
    }

  override fun startPictureInPicture() {
    check(allowsPictureInPicture) { "Set allowsPictureInPicture on the VideoView before starting picture in picture." }
    check(shownPlayer != null) { "The VideoView has no player to show in picture in picture." }
    val activity = AndroidHost.activity
    requestedPictureInPicture = true
    try {
      activity.enterPictureInPictureMode(pictureInPictureParams(autoEnter = false))
    } catch (error: IllegalStateException) {
      requestedPictureInPicture = false
      if (!BuildConfig.DEBUG) throw error
      throw IllegalStateException(
        "Picture in picture needs android:supportsPictureInPicture=\"true\" on the activity in AndroidManifest.xml.",
        error,
      )
    }
  }

  override fun stopPictureInPicture() {
    if (!isPictureInPictureActive) return
    // Android has no call to leave picture in picture. Bringing the task back to the front ends it.
    val activity = AndroidHost.activity
    activity.startActivity(
      android.content.Intent(activity, activity.javaClass).addFlags(android.content.Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)
    )
  }

  private fun updatePictureInPictureRegistration(isAttached: Boolean = container.isAttachedToWindow) {
    if (allowsPictureInPicture && isAttached) {
      if (registeredActivity != null) return
      val activity = runCatching { AndroidHost.activity }.getOrNull() ?: return
      registeredActivity = activity
      activity.addOnPictureInPictureModeChangedListener(pictureInPictureListener)
      updateAutoEnter()
    } else {
      val activity = registeredActivity ?: return
      activity.removeOnPictureInPictureModeChangedListener(pictureInPictureListener)
      if (Build.VERSION.SDK_INT >= 31) activity.setPictureInPictureParams(pictureInPictureParams(autoEnter = false))
      registeredActivity = null
    }
  }

  /** On Android 12 and later the system starts picture in picture itself while auto enter is on. */
  private fun updateAutoEnter() {
    if (Build.VERSION.SDK_INT < 31) return
    val activity = registeredActivity ?: return
    val autoEnter = allowsPictureInPicture && startsPictureInPictureAutomatically && shownPlayer?.isPlaying == true
    activity.setPictureInPictureParams(pictureInPictureParams(autoEnter))
  }

  private fun pictureInPictureParams(autoEnter: Boolean): PictureInPictureParams {
    val builder = PictureInPictureParams.Builder()
    val size = container.videoSize
    if (size.width > 0 && size.height > 0) {
      // Android rejects aspect ratios outside 1:2.39 to 2.39:1.
      val ratio = (size.width / size.height).coerceIn(1 / 2.39, 2.39)
      builder.setAspectRatio(Rational((ratio * 10_000).toInt(), 10_000))
    }
    val bounds = Rect()
    if (container.getGlobalVisibleRect(bounds)) builder.setSourceRectHint(bounds)
    if (Build.VERSION.SDK_INT >= 31) builder.setAutoEnterEnabled(autoEnter).setSeamlessResizeEnabled(true)
    return builder.build()
  }

  companion object : HybridNativeVideoViewSpec.Companion {
    override fun constructor(): HybridNativeVideoView {
      val container = VideoContainerView(AndroidHost.context)
      return HybridNativeVideoView(container, ViewState(container))
    }
  }
}
