package com.margelo.nitro.media

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.os.Build
import androidx.annotation.OptIn
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.offline.Download
import androidx.media3.exoplayer.offline.DownloadManager
import androidx.media3.exoplayer.offline.DownloadNotificationHelper
import androidx.media3.exoplayer.offline.DownloadService
import androidx.media3.exoplayer.scheduler.Scheduler

/**
 * Runs `MediaDownloads` in the foreground with a progress notification, so
 * downloads continue while the app is in the background.
 *
 * Declare it in the app's AndroidManifest.xml to use `MediaDownloads`.
 */
@OptIn(UnstableApi::class)
class MediaDownloadService :
  DownloadService(NOTIFICATION_ID, DEFAULT_FOREGROUND_NOTIFICATION_UPDATE_INTERVAL, null, 0, 0) {
  private val notifications by lazy { DownloadNotificationHelper(this, CHANNEL_ID) }

  override fun onCreate() {
    // The library has no string resources, so the channel is created here instead of by DownloadService.
    if (Build.VERSION.SDK_INT >= 26) {
      val channel = NotificationChannel(CHANNEL_ID, "Downloads", NotificationManager.IMPORTANCE_LOW)
      getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
    }
    super.onCreate()
  }

  override fun getDownloadManager(): DownloadManager = DownloadStore.manager(this)

  override fun getScheduler(): Scheduler? = null

  override fun getForegroundNotification(downloads: MutableList<Download>, notMetRequirements: Int): Notification =
    notifications.buildProgressNotification(
      this,
      android.R.drawable.stat_sys_download,
      launchIntent(),
      null,
      downloads,
      notMetRequirements,
    )

  private fun launchIntent(): PendingIntent? {
    val intent = packageManager.getLaunchIntentForPackage(packageName) ?: return null
    return PendingIntent.getActivity(this, 0, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
  }

  private companion object {
    const val NOTIFICATION_ID = 0x6e6d64
    const val CHANNEL_ID = "react-nitro-media-downloads"
  }
}
