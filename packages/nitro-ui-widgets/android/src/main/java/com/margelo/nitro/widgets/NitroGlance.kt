package com.margelo.nitro.widgets

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProviderInfo
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.os.Build
import android.widget.RemoteViews
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.unit.DpSize
import androidx.compose.ui.unit.dp
import androidx.glance.GlanceId
import androidx.glance.GlanceTheme
import androidx.glance.LocalSize
import androidx.glance.action.ActionParameters
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetManager
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.SizeMode
import androidx.glance.appwidget.action.ActionCallback
import androidx.glance.appwidget.compose
import androidx.glance.appwidget.provideContent
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

/**
 * A widget kind's receiver. `nitro-ui prepare` generates one subclass per `*.widget.tsx` file and
 * declares it in the app's manifest, so the kind survives in the class.
 */
abstract class NitroGlanceReceiver(val kind: String) : GlanceAppWidgetReceiver() {
  override val glanceAppWidget: GlanceAppWidget
    get() = NitroGlanceWidget(kind)

  override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
    super.onUpdate(context, appWidgetManager, appWidgetIds)
    HybridAndroidWidgets.initialize(context)
    // Advance active Glance sessions to the current timeline entry and schedule the next wake-up.
    NitroWidgetStore.bumpRevision()
    NitroGlanceWidgets.scheduleNext(context, kind)
    // A newly placed widget, or Android's periodic update: ask the app's runtime for a fresh timeline.
    NitroWidgetStore.requestUpdate(context, kind)
  }

  override fun onDeleted(context: Context, appWidgetIds: IntArray) {
    super.onDeleted(context, appWidgetIds)
    for (id in appWidgetIds) {
      NitroWidgetStore.removeWidgetInstance(context, kind, id)
    }
  }

  override fun onDisabled(context: Context) {
    super.onDisabled(context)
    NitroGlanceWidgets.cancelSchedule(context, kind)
  }
}

/** Draws the entry of a kind's stored timeline for the current time and the widget's size. */
class NitroGlanceWidget(private val kind: String) : GlanceAppWidget() {
  override val sizeMode: SizeMode = SizeMode.Exact

  override suspend fun provideGlance(context: Context, id: GlanceId) {
    val appWidgetId = runCatching { GlanceAppWidgetManager(context).getAppWidgetId(id) }.getOrNull()
    NitroGlanceWidgets.scheduleNext(context, kind)
    provideContent {
      // GlanceTheme binds Android 12+ Material You dynamic wallpaper color tokens.
      GlanceTheme {
        // Glance keeps a session running for a while after it draws. Reading the timeline inside the
        // composition, keyed on the store's revision, lets a new timeline reach a running session.
        val revision by NitroWidgetStore.revision.collectAsState()
        val timelines = remember(revision) { NitroWidgetStore.timelines(context, kind, appWidgetId) }
        // A bump without a new timeline (the next-entry alarm or a system appearance change) returns the
        // same cached object, so time and night mode are read here and passed in. Otherwise strong
        // skipping would skip Content and keep the old entry or color-scheme tree.
        val now = remember(revision) { System.currentTimeMillis() }
        val isDark = remember(revision) {
          (context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) ==
            Configuration.UI_MODE_NIGHT_YES
        }
        Content(timelines, now, isDark)
      }
    }
  }

  @Composable
  private fun Content(timelines: NitroTimelines?, now: Long, isDark: Boolean) {
    val size = LocalSize.current
    val family = timelines?.family(size.width.value, size.height.value)
    val entry = family?.entry(now)
    NitroWidgetContent(
      kind = kind,
      entry = entry,
      background = timelines?.background,
      backgroundGradient = timelines?.backgroundGradient,
      contentMarginsDisabled = timelines?.contentMarginsDisabled == true,
      isDark = isDark,
    )
  }
}

/** Runs a `Button` or `Toggle` action: the app's runtime performs it, now or when the app next starts. */
class NitroActionCallback : ActionCallback {
  override suspend fun onAction(context: Context, glanceId: GlanceId, parameters: ActionParameters) {
    val kind = parameters[NitroGlanceKeys.kind] ?: return
    val action = parameters[NitroGlanceKeys.action] ?: return
    NitroWidgetStore.recordAction(context, kind, action, parameters[NitroGlanceKeys.value])
  }
}

internal object NitroGlanceKeys {
  val kind = ActionParameters.Key<String>("nitro.kind")
  val action = ActionParameters.Key<String>("nitro.action")
  val value = ActionParameters.Key<Boolean>("nitro.value")
}

internal object NitroGlanceWidgets {
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)

  /** Each kind's receiver, read from the app's manifest. */
  fun receivers(context: Context): List<Pair<String, ComponentName>> {
    val manager = AppWidgetManager.getInstance(context)
    return manager.getInstalledProvidersForPackage(context.packageName, null).mapNotNull { info ->
      val receiver = runCatching { Class.forName(info.provider.className).getDeclaredConstructor().newInstance() }.getOrNull()
      if (receiver is NitroGlanceReceiver) receiver.kind to info.provider else null
    }
  }

  /** Composes a live Glance RemoteViews snapshot for Android 15+ widget previews and pin dialogs. */
  suspend fun composePreview(context: Context, kind: String): RemoteViews? {
    val timelines = NitroWidgetStore.timelines(context, kind) ?: return null
    val family = timelines.families.firstOrNull { it.family == "medium" } ?: timelines.families.firstOrNull() ?: return null
    val size = DpSize(family.width.dp, family.height.dp)
    return runCatching { NitroGlanceWidget(kind).compose(context, size = size) }.getOrNull()
  }

  /** Pushes a live Glance preview to Android 15+'s `AppWidgetManager.setWidgetPreview`. */
  suspend fun updatePreview(context: Context, kind: String): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) return false
    val component = receivers(context).firstOrNull { it.first == kind }?.second ?: return false
    val preview = composePreview(context, kind) ?: return false
    return runCatching {
      AppWidgetManager.getInstance(context).setWidgetPreview(
        component,
        AppWidgetProviderInfo.WIDGET_CATEGORY_HOME_SCREEN,
        preview,
      )
    }.getOrDefault(false)
  }

  /** Redraws every placed widget across all registered kinds (e.g. after a system appearance change). */
  fun updateAll(context: Context) {
    NitroWidgetStore.bumpRevision()
    for ((kind, _) in receivers(context)) {
      update(context, kind)
    }
  }

  /**
   * Redraws every placed widget of a kind. Every kind shares the [NitroGlanceWidget] class, so
   * `updateAll` would redraw all kinds. This looks up the kind's own widgets through its receiver.
   */
  fun update(context: Context, kind: String) {
    val component = receivers(context).firstOrNull { it.first == kind }?.second ?: return
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.VANILLA_ICE_CREAM) {
      scope.launch { updatePreview(context, kind) }
    }
    val ids = AppWidgetManager.getInstance(context).getAppWidgetIds(component)
    if (ids.isEmpty()) {
      cancelSchedule(context, kind)
      return
    }
    scheduleNext(context, kind)
    scope.launch {
      val glance = GlanceAppWidgetManager(context)
      val widget = NitroGlanceWidget(kind)
      for (id in ids) {
        runCatching { widget.update(context, glance.getGlanceIdBy(id)) }
      }
    }
  }

  fun updateWidget(context: Context, kind: String, appWidgetId: Int) {
    scheduleNext(context, kind)
    scope.launch {
      val glance = GlanceAppWidgetManager(context)
      val widget = NitroGlanceWidget(kind)
      runCatching { widget.update(context, glance.getGlanceIdBy(appWidgetId)) }
    }
  }

  /** Schedules an inexact alarm for the earliest next entry across all placed widgets of [kind]. */
  fun scheduleNext(context: Context, kind: String) {
    val component = receivers(context).firstOrNull { it.first == kind }?.second ?: return
    val manager = AppWidgetManager.getInstance(context)
    val ids = manager.getAppWidgetIds(component)
    if (ids.isEmpty()) {
      cancelSchedule(context, kind)
      return
    }
    val now = System.currentTimeMillis()
    val nextTime = ids.asIterable().mapNotNull { id ->
      val timelines = NitroWidgetStore.timelines(context, kind, id) ?: return@mapNotNull null
      val options = manager.getAppWidgetOptions(id)
      val width = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH).toFloat()
      val height = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT).toFloat()
      timelines.family(width, height)?.nextUpdate(now)
    }.minOrNull() ?: return
    val intent = Intent(AppWidgetManager.ACTION_APPWIDGET_UPDATE).setComponent(component)
      .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
    val pending = PendingIntent.getBroadcast(context, kind.hashCode(), intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    val alarms = context.getSystemService(AlarmManager::class.java) ?: return
    // Inexact, so the app needs no exact-alarm permission. Glance redraws within a few minutes.
    alarms.set(AlarmManager.RTC, nextTime, pending)
  }

  fun cancelSchedule(context: Context, kind: String) {
    val component = receivers(context).firstOrNull { it.first == kind }?.second ?: return
    val intent = Intent(AppWidgetManager.ACTION_APPWIDGET_UPDATE).setComponent(component)
    val pending = PendingIntent.getBroadcast(context, kind.hashCode(), intent, PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE) ?: return
    context.getSystemService(AlarmManager::class.java)?.cancel(pending)
    pending.cancel()
  }
}
