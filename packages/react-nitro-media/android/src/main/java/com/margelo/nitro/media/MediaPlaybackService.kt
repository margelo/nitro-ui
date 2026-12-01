package com.margelo.nitro.media

import android.content.Intent
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService

/**
 * Keeps the player that owns the now playing info running in the background,
 * and shows its media notification.
 *
 * Declare it in the app's AndroidManifest.xml to use `showNowPlayingNotification`.
 */
class MediaPlaybackService : MediaSessionService() {
  override fun onCreate() {
    super.onCreate()
    NowPlaying.service = this
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    // Android restarts a sticky service after the process dies, but the new process has no
    // player until the app runs again. Stop instead of showing a notification that can't play.
    if (NowPlaying.session == null) {
      stopSelf(startId)
      return START_NOT_STICKY
    }
    return super.onStartCommand(intent, flags, startId)
  }

  override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaSession? = NowPlaying.session

  override fun onTaskRemoved(rootIntent: Intent?) {
    val player = NowPlaying.session?.player
    if (player == null || !player.playWhenReady || player.mediaItemCount == 0) stopSelf()
  }

  override fun onDestroy() {
    if (NowPlaying.service === this) NowPlaying.service = null
    super.onDestroy()
  }
}
