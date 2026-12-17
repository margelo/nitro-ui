package com.margelo.nitro.widgets

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.net.Uri
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

/** Dispatches inline notification action button taps from Android Live Updates back to Nitro widgets/activities. */
class NitroLiveUpdateActionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    HybridAndroidWidgets.initialize(context)
    val kind = intent.getStringExtra(EXTRA_KIND) ?: return
    val action = intent.getStringExtra(EXTRA_ACTION) ?: return
    NitroWidgetStore.recordAction(context, kind, action, null)
  }

  companion object {
    const val EXTRA_KIND = "nitro.live_update.kind"
    const val EXTRA_ACTION = "nitro.live_update.action"
  }
}

/**
 * Renders Live Activities on Android as ongoing progress notifications, using Android 16's
 * `Notification.ProgressStyle` Live Updates API when available and falling back to standard
 * ongoing progress notifications on Android 8-15.
 */
internal object NitroLiveUpdateManager {
  private const val CHANNEL_SILENT = "nitro_live_activities"
  private const val CHANNEL_ALERT = "nitro_live_activities_alerts"
  private const val PREF_KEY = "live_activities.records"
  private const val MAX_RECORDS = 20

  fun areEnabled(context: Context): Boolean {
    val manager = context.getSystemService(NotificationManager::class.java) ?: return false
    return manager.areNotificationsEnabled()
  }

  fun start(
    context: Context,
    kind: String,
    title: String,
    subtitle: String,
    progress: Double,
    maxProgress: Double,
    accentColor: String?,
    url: String?,
    actionsJson: String?,
    attributesJson: String,
    stateJson: String,
  ): String {
    ensureChannels(context)
    val id = UUID.randomUUID().toString()
    val notificationId = id.hashCode()
    val record = JSONObject()
      .put("id", id)
      .put("notificationId", notificationId)
      .put("kind", kind)
      .put("status", AndroidLiveActivityStatus.ACTIVE.stringValue)
      .put("title", title)
      .put("subtitle", subtitle)
      .put("accentColor", accentColor ?: JSONObject.NULL)
      .put("url", url ?: JSONObject.NULL)
      .put("actions", actionsJson ?: JSONObject.NULL)
      .put("attributes", attributesJson)
      .put("state", stateJson)
    saveRecord(context, record)
    notify(
      context = context,
      kind = kind,
      notificationId = notificationId,
      title = title,
      subtitle = subtitle,
      progress = progress,
      maxProgress = maxProgress,
      accentColor = accentColor,
      url = url,
      actionsJson = actionsJson,
      ongoing = true,
      alertTitle = null,
      alertBody = null,
    )
    return id
  }

  fun update(
    context: Context,
    id: String,
    title: String,
    subtitle: String,
    progress: Double,
    maxProgress: Double,
    actionsJson: String?,
    stateJson: String,
    alertTitle: String?,
    alertBody: String?,
  ) {
    ensureChannels(context)
    val records = loadRecords(context)
    var target: JSONObject? = null
    for (index in 0 until records.length()) {
      val item = records.optJSONObject(index) ?: continue
      if (item.optString("id") == id) {
        item.put("title", title)
        item.put("subtitle", subtitle)
        item.put("state", stateJson)
        if (actionsJson != null) item.put("actions", actionsJson)
        target = item
        break
      }
    }
    if (target == null) return
    persistRecords(context, records)
    notify(
      context = context,
      kind = target.optString("kind"),
      notificationId = target.optInt("notificationId", id.hashCode()),
      title = title,
      subtitle = subtitle,
      progress = progress,
      maxProgress = maxProgress,
      accentColor = target.optStringOrNull("accentColor"),
      url = target.optStringOrNull("url"),
      actionsJson = actionsJson ?: target.optStringOrNull("actions"),
      ongoing = true,
      alertTitle = alertTitle,
      alertBody = alertBody,
    )
  }

  fun end(context: Context, id: String, stateJson: String?, immediate: Boolean) {
    val manager = context.getSystemService(NotificationManager::class.java)
    val records = loadRecords(context)
    var target: JSONObject? = null
    for (index in 0 until records.length()) {
      val item = records.optJSONObject(index) ?: continue
      if (item.optString("id") == id) {
        item.put("status", AndroidLiveActivityStatus.ENDED.stringValue)
        if (stateJson != null) item.put("state", stateJson)
        target = item
        break
      }
    }
    if (target == null) return
    persistRecords(context, records)
    val notificationId = target.optInt("notificationId", id.hashCode())
    if (immediate) {
      manager?.cancel(notificationId)
    } else {
      notify(
        context = context,
        kind = target.optString("kind"),
        notificationId = notificationId,
        title = target.optString("title", target.optString("kind")),
        subtitle = target.optString("subtitle", ""),
        progress = 100.0,
        maxProgress = 100.0,
        accentColor = target.optStringOrNull("accentColor"),
        url = target.optStringOrNull("url"),
        actionsJson = null,
        ongoing = false,
        alertTitle = null,
        alertBody = null,
      )
    }
  }

  fun list(context: Context): Array<AndroidLiveActivityRecord> {
    val records = loadRecords(context)
    val result = mutableListOf<AndroidLiveActivityRecord>()
    for (index in 0 until records.length()) {
      val item = records.optJSONObject(index) ?: continue
      val status = AndroidLiveActivityStatus.fromString(item.optString("status", "active"))
        ?: AndroidLiveActivityStatus.ACTIVE
      result.add(
        AndroidLiveActivityRecord(
          id = item.optString("id"),
          kind = item.optString("kind"),
          status = status,
          attributes = item.optString("attributes", "{}"),
          state = item.optString("state", "{}"),
        )
      )
    }
    return result.toTypedArray()
  }

  private fun notify(
    context: Context,
    kind: String,
    notificationId: Int,
    title: String,
    subtitle: String,
    progress: Double,
    maxProgress: Double,
    accentColor: String?,
    url: String?,
    actionsJson: String?,
    ongoing: Boolean,
    alertTitle: String?,
    alertBody: String?,
  ) {
    val manager = context.getSystemService(NotificationManager::class.java) ?: return
    val channelId = if (alertTitle != null) CHANNEL_ALERT else CHANNEL_SILENT
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Notification.Builder(context, channelId)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(context)
    }

    val icon = context.applicationInfo.icon.takeIf { it != 0 } ?: android.R.drawable.ic_dialog_info
    val displayTitle = alertTitle ?: title
    val displayText = alertBody ?: subtitle
    builder
      .setSmallIcon(icon)
      .setContentTitle(displayTitle)
      .setContentText(displayText)
      .setOngoing(ongoing)
      .setOnlyAlertOnce(alertTitle == null)
      .setAutoCancel(!ongoing)

    accentColor?.let { raw ->
      val isDark = (context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) ==
        Configuration.UI_MODE_NIGHT_YES
      val resolved = NitroColors.splitDynamic(raw)?.let { (light, dark) -> if (isDark) dark else light } ?: raw
      val parsed = NitroColors.parse(resolved) ?: NitroColors.named(resolved)
      if (parsed != 0) builder.setColor(parsed)
    }

    val tapIntent = contentIntent(context, url)
    if (tapIntent != null) {
      val pending = PendingIntent.getActivity(
        context,
        notificationId,
        tapIntent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
      )
      builder.setContentIntent(pending)
    }

    val hasDeterminateProgress = maxProgress > 0.0 && progress >= 0.0
    val maxInt = if (hasDeterminateProgress) maxProgress.toInt().coerceAtLeast(1) else 0
    val currentInt = if (hasDeterminateProgress) progress.toInt().coerceIn(0, maxInt) else 0

    val appliedProgressStyle = hasDeterminateProgress && applyAndroid16ProgressStyle(builder, currentInt, maxInt, ongoing)
    if (!appliedProgressStyle && hasDeterminateProgress) {
      builder.setProgress(maxInt, currentInt, false)
    }

    if (!actionsJson.isNullOrEmpty() && kind.isNotEmpty()) {
      val parsedActions = runCatching { JSONArray(actionsJson) }.getOrNull()
      if (parsedActions != null) {
        val limit = minOf(parsedActions.length(), 3)
        for (index in 0 until limit) {
          val item = parsedActions.optJSONObject(index) ?: continue
          val label = item.optString("label", "").trim()
          val action = item.optString("action", "")
          if (label.isEmpty() || action.isEmpty()) continue
          val actionIntent = Intent(context, NitroLiveUpdateActionReceiver::class.java)
            .putExtra(NitroLiveUpdateActionReceiver.EXTRA_KIND, kind)
            .putExtra(NitroLiveUpdateActionReceiver.EXTRA_ACTION, action)
          val requestCode = notificationId * 31 + index + 1
          val pending = PendingIntent.getBroadcast(
            context,
            requestCode,
            actionIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
          )
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            builder.addAction(Notification.Action.Builder(null, label, pending).build())
          } else {
            @Suppress("DEPRECATION")
            builder.addAction(0, label, pending)
          }
        }
      }
    }

    runCatching { manager.notify(notificationId, builder.build()) }
  }

  /** Uses Android 16 (API 36) `Notification.ProgressStyle` + promoted ongoing Live Updates via reflection when running on API 36+. */
  private fun applyAndroid16ProgressStyle(
    builder: Notification.Builder,
    progress: Int,
    maxProgress: Int,
    ongoing: Boolean,
  ): Boolean {
    if (Build.VERSION.SDK_INT < 36) return false
    return runCatching {
      val styleClass = Class.forName("android.app.Notification\$ProgressStyle")
      val style = styleClass.getDeclaredConstructor().newInstance()
      styleClass.getMethod("setProgress", Int::class.javaPrimitiveType).invoke(style, progress)
      val segmentClass = Class.forName("android.app.Notification\$ProgressStyle\$Segment")
      val segment = segmentClass.getDeclaredConstructor(Int::class.javaPrimitiveType).newInstance(maxProgress)
      styleClass.getMethod("addProgressSegment", segmentClass).invoke(style, segment)
      builder.setStyle(style as Notification.Style)
      if (ongoing) {
        Notification.Builder::class.java
          .getMethod("setRequestPromotedOngoing", Boolean::class.javaPrimitiveType)
          .invoke(builder, true)
      }
      true
    }.getOrDefault(false)
  }

  private fun contentIntent(context: Context, url: String?): Intent? {
    if (!url.isNullOrEmpty()) {
      val uri = Uri.parse(url)
      val intent = Intent(Intent.ACTION_VIEW, uri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      val appScheme = NitroWidgetStore.urlScheme(context)
      if (appScheme != null && uri.scheme?.equals(appScheme, ignoreCase = true) == true) {
        intent.setPackage(context.packageName)
      }
      return intent
    }
    return context.packageManager.getLaunchIntentForPackage(context.packageName)
  }

  private fun ensureChannels(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = context.getSystemService(NotificationManager::class.java) ?: return
    if (manager.getNotificationChannel(CHANNEL_SILENT) == null) {
      manager.createNotificationChannel(
        NotificationChannel(CHANNEL_SILENT, "Live Updates", NotificationManager.IMPORTANCE_LOW).apply {
          description = "Ongoing live activity progress updates"
        }
      )
    }
    if (manager.getNotificationChannel(CHANNEL_ALERT) == null) {
      manager.createNotificationChannel(
        NotificationChannel(CHANNEL_ALERT, "Live Activity Alerts", NotificationManager.IMPORTANCE_HIGH).apply {
          description = "Important live activity state changes"
        }
      )
    }
  }

  private fun loadRecords(context: Context): JSONArray {
    val raw = NitroWidgetStore.preferences(context).getString(PREF_KEY, "[]") ?: "[]"
    return runCatching { JSONArray(raw) }.getOrDefault(JSONArray())
  }

  private fun saveRecord(context: Context, record: JSONObject) {
    val records = loadRecords(context)
    records.put(record)
    while (records.length() > MAX_RECORDS) records.remove(0)
    persistRecords(context, records)
  }

  private fun persistRecords(context: Context, records: JSONArray) {
    NitroWidgetStore.preferences(context).edit().putString(PREF_KEY, records.toString()).apply()
  }
}
