package com.margelo.nitroui.example

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import com.margelo.nitro.storage.StorageModule
import com.margelo.nitroui.runtime.NitroApplication

private const val CHANNEL = "example-start"

/**
 * Starts the app's JavaScript with no Activity, as a media or sync service would. In a Release build, run
 * `adb shell am start-foreground-service com.margelo.nitroui.example/.ExampleStartService` while the app is
 * closed and then open it: the Platform screen shows how long JavaScript ran before its window. Only the
 * shell can start it, and Android ends it after a few minutes. A media service would run as a `mediaPlayback`
 * foreground service instead of this short one.
 */
class ExampleStartService : Service() {
  override fun onCreate() {
    super.onCreate()
    showNotification()
    // Activity initializers have not run, and the bundle opens storage.
    StorageModule.initialize(this)
    NitroApplication.start(this)
  }

  // Android requires a notification from a service the shell starts while the app is closed.
  private fun showNotification() {
    val manager = getSystemService(NotificationManager::class.java)
    manager.createNotificationChannel(NotificationChannel(CHANNEL, "Example start", NotificationManager.IMPORTANCE_LOW))
    val notification =
      Notification.Builder(this, CHANNEL)
        .setSmallIcon(android.R.drawable.stat_notify_sync)
        .setContentTitle("NitroUI runs JavaScript without an Activity")
        .build()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      startForeground(1, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SHORT_SERVICE)
    } else {
      startForeground(1, notification)
    }
  }

  override fun onTimeout(startId: Int) = stopSelf()

  override fun onDestroy() {
    NitroApplication.stop()
    super.onDestroy()
  }

  override fun onBind(intent: Intent?): IBinder? = null
}
