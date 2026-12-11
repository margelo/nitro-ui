package com.margelo.nitro.widgets

import android.content.Context
import android.content.SharedPreferences
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.invoke
import java.io.File
import java.net.URLEncoder
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.update
import org.json.JSONArray
import org.json.JSONObject

/**
 * Keeps what Android widgets need while the app isn't running: the timelines the app's runtime
 * rendered, data the app stored for them, and actions that wait for the app.
 */
internal object NitroWidgetStore {
  private const val PREFERENCES = "nitro-ui.widgets"
  private const val ACTIONS = "nitro-ui.widgets.actions"
  private const val CONTROL_PERFORMS = "nitro-ui.widgets.controlPerforms"
  private const val MAX_QUEUED_ACTIONS = 50

  private var onUpdateRequest: Callback<(kind: String) -> Unit>? = null
  private var onAction: Callback<(json: String) -> Unit>? = null
  private var onControlRequest: Callback<(kind: String) -> Unit>? = null
  private var onControlPerform: Callback<(json: String) -> Unit>? = null

  private val lock = Any()
  private val timelines = HashMap<String, NitroTimelines>()

  /** Changes whenever a timeline is stored or an update broadcast arrives, so running Glance sessions recompose. */
  val revision = MutableStateFlow(0L)

  fun bumpRevision() {
    revision.update { it + 1 }
  }

  fun preferences(context: Context): SharedPreferences =
    context.applicationContext.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)

  fun urlScheme(context: Context): String? {
    val appContext = context.applicationContext
    val id = appContext.resources.getIdentifier("nitro_ui_url_scheme", "string", appContext.packageName)
    if (id == 0) return null
    return appContext.getString(id).takeIf { it.isNotEmpty() }
  }

  fun dataKey(kind: String) = "data.$kind"

  private fun optionsKey(kind: String, parameter: String) = "options.$kind.$parameter"

  private fun configKey(kind: String, widgetId: Int) = "config.$kind.$widgetId"

  private fun controlStateKey(kind: String) = "control.$kind"

  private fun controlConfigKey(kind: String) = "control_config.$kind"

  private fun widgetCacheKey(kind: String, widgetId: Int) = "$kind#$widgetId"

  private fun timelineFile(context: Context, kind: String, widgetId: Int? = null): File {
    val dir = File(context.applicationContext.filesDir, "NitroWidgetTimelines")
    val encoded = URLEncoder.encode(kind, "UTF-8").replace("+", "%20")
    val suffix = if (widgetId == null) "" else "_$widgetId"
    return File(dir, "$encoded$suffix.json")
  }

  private fun writeAtomic(destination: File, content: String) {
    val directory = destination.parentFile ?: return
    directory.mkdirs()
    val temporary = File.createTempFile(".timeline-", ".tmp", directory)
    try {
      temporary.writeText(content)
      if (!temporary.renameTo(destination)) {
        destination.delete()
        temporary.renameTo(destination)
      }
    } catch (_: Throwable) {
      temporary.delete()
    }
  }

  fun setTimelines(context: Context, kind: String, json: String) {
    val parsed = NitroTimelines.parse(json)
    synchronized(lock) { timelines[kind] = parsed }
    writeAtomic(timelineFile(context, kind), json)
    bumpRevision()
  }

  fun setWidgetTimelines(context: Context, kind: String, widgetId: Int, json: String) {
    val parsed = NitroTimelines.parse(json)
    synchronized(lock) { timelines[widgetCacheKey(kind, widgetId)] = parsed }
    writeAtomic(timelineFile(context, kind, widgetId), json)
    bumpRevision()
  }

  fun timelines(context: Context, kind: String, widgetId: Int? = null): NitroTimelines? {
    if (widgetId != null) {
      val key = widgetCacheKey(kind, widgetId)
      synchronized(lock) { timelines[key]?.let { return it } }
      val file = timelineFile(context, kind, widgetId)
      val json = if (file.exists()) runCatching { file.readText() }.getOrNull() else null
      if (json != null) {
        val parsed = runCatching { NitroTimelines.parse(json) }.getOrNull()
        if (parsed != null) {
          synchronized(lock) { timelines[key] = parsed }
          return parsed
        }
      }
    }
    synchronized(lock) { timelines[kind]?.let { return it } }
    val file = timelineFile(context, kind)
    val json = if (file.exists()) runCatching { file.readText() }.getOrNull() else null
    if (json == null) return null
    val parsed = runCatching { NitroTimelines.parse(json) }.getOrNull() ?: return null
    synchronized(lock) { timelines[kind] = parsed }
    return parsed
  }

  fun setParameterOptions(context: Context, kind: String, parameter: String, json: String) {
    preferences(context).edit().putString(optionsKey(kind, parameter), json).apply()
  }

  fun getParameterOptions(context: Context, kind: String, parameter: String): String? =
    preferences(context).getString(optionsKey(kind, parameter), null)

  fun setWidgetConfiguration(context: Context, kind: String, widgetId: Int, json: String) {
    preferences(context).edit().putString(configKey(kind, widgetId), json).apply()
  }

  fun getWidgetConfiguration(context: Context, kind: String, widgetId: Int): String? =
    preferences(context).getString(configKey(kind, widgetId), null)

  fun removeWidgetInstance(context: Context, kind: String, widgetId: Int) {
    preferences(context).edit().remove(configKey(kind, widgetId)).apply()
    synchronized(lock) { timelines.remove(widgetCacheKey(kind, widgetId)) }
    timelineFile(context, kind, widgetId).delete()
  }

  fun hasActiveRuntime(): Boolean = synchronized(lock) {
    onUpdateRequest != null || onAction != null || onControlRequest != null || onControlPerform != null
  }

  fun hasPendingActions(context: Context): Boolean = synchronized(lock) {
    val actions = JSONArray(preferences(context).getString(ACTIONS, "[]"))
    val controls = JSONArray(preferences(context).getString(CONTROL_PERFORMS, "[]"))
    actions.length() > 0 || controls.length() > 0
  }

  fun setControlState(context: Context, kind: String, json: String) {
    preferences(context).edit().putString(controlStateKey(kind), json).apply()
    bumpRevision()
  }

  fun getControlState(context: Context, kind: String): String? =
    preferences(context).getString(controlStateKey(kind), null)

  fun setControlConfiguration(context: Context, kind: String, json: String) {
    preferences(context).edit().putString(controlConfigKey(kind), json).apply()
  }

  fun getControlConfiguration(context: Context, kind: String): String? =
    preferences(context).getString(controlConfigKey(kind), null)

  fun setOnControlRequest(listener: Callback<(kind: String) -> Unit>?) {
    synchronized(lock) { onControlRequest = listener }
  }

  fun setOnControlPerformAndDrain(context: Context, listener: Callback<(json: String) -> Unit>?): List<String> {
    synchronized(lock) {
      onControlPerform = listener
      if (listener == null) return emptyList()
      return drainControlPerformsLocked(context)
    }
  }

  fun requestControlUpdate(context: Context, kind: String) {
    val listener = synchronized(lock) { onControlRequest }
    if (listener == null) {
      NitroWidgetWorker.enqueue(context, kind)
      return
    }
    if (runCatching { listener(kind) }.isFailure) {
      synchronized(lock) {
        if (onControlRequest === listener) onControlRequest = null
      }
      NitroWidgetWorker.enqueue(context, kind)
    }
  }

  fun recordControlPerform(context: Context, kind: String, value: Boolean?) {
    val event = JSONObject().put("kind", kind).put("value", value ?: JSONObject.NULL).toString()
    val listener = synchronized(lock) {
      val current = onControlPerform
      if (current == null) {
        enqueueControlPerformLocked(context, event)
      }
      current
    }
    if (listener == null) {
      NitroWidgetWorker.enqueue(context, kind)
      return
    }
    if (runCatching { listener(event) }.isFailure) {
      synchronized(lock) {
        if (onControlPerform === listener) onControlPerform = null
        enqueueControlPerformLocked(context, event)
      }
      NitroWidgetWorker.enqueue(context, kind)
    }
  }

  private fun enqueueControlPerformLocked(context: Context, event: String) {
    val preferences = preferences(context)
    val queue = JSONArray(preferences.getString(CONTROL_PERFORMS, "[]"))
    queue.put(event)
    while (queue.length() > MAX_QUEUED_ACTIONS) queue.remove(0)
    preferences.edit().putString(CONTROL_PERFORMS, queue.toString()).apply()
  }

  private fun drainControlPerformsLocked(context: Context): List<String> {
    val preferences = preferences(context)
    val queue = JSONArray(preferences.getString(CONTROL_PERFORMS, "[]"))
    preferences.edit().remove(CONTROL_PERFORMS).apply()
    return List(queue.length()) { queue.getString(it) }
  }

  fun setOnUpdateRequest(listener: Callback<(kind: String) -> Unit>?) {
    synchronized(lock) { onUpdateRequest = listener }
  }

  fun setOnActionAndDrain(context: Context, listener: Callback<(json: String) -> Unit>?): List<String> {
    synchronized(lock) {
      onAction = listener
      if (listener == null) return emptyList()
      return drainActionsLocked(context)
    }
  }

  /** Asks the app's runtime for a new timeline, or runs a headless background refresh when the app isn't running. */
  fun requestUpdate(context: Context, kind: String) {
    val listener = synchronized(lock) { onUpdateRequest }
    if (listener == null) {
      NitroWidgetWorker.enqueue(context, kind)
      return
    }
    if (runCatching { listener(kind) }.isFailure) {
      synchronized(lock) {
        if (onUpdateRequest === listener) onUpdateRequest = null
      }
      NitroWidgetWorker.enqueue(context, kind)
    }
  }

  /** Hands an action to the app, or queues it and schedules a headless background worker. */
  fun recordAction(context: Context, kind: String, action: String, value: Boolean?) {
    val event = JSONObject().put("kind", kind).put("action", action).put("value", value ?: JSONObject.NULL).toString()
    val listener = synchronized(lock) {
      val current = onAction
      if (current == null) {
        enqueueActionLocked(context, event)
      }
      current
    }
    if (listener == null) {
      NitroWidgetWorker.enqueue(context, kind)
      return
    }
    if (runCatching { listener(event) }.isFailure) {
      synchronized(lock) {
        if (onAction === listener) onAction = null
        enqueueActionLocked(context, event)
      }
      NitroWidgetWorker.enqueue(context, kind)
    }
  }

  private fun enqueueActionLocked(context: Context, event: String) {
    val preferences = preferences(context)
    val queue = JSONArray(preferences.getString(ACTIONS, "[]"))
    queue.put(event)
    while (queue.length() > MAX_QUEUED_ACTIONS) queue.remove(0)
    preferences.edit().putString(ACTIONS, queue.toString()).apply()
  }

  private fun drainActionsLocked(context: Context): List<String> {
    val preferences = preferences(context)
    val queue = JSONArray(preferences.getString(ACTIONS, "[]"))
    preferences.edit().remove(ACTIONS).apply()
    return List(queue.length()) { queue.getString(it) }
  }
}

/** A kind's timelines, one per family, as the app's runtime rendered them. */
internal class NitroTimelines(
  val background: String?,
  val backgroundGradient: JSONObject?,
  val contentMarginsDisabled: Boolean,
  val families: List<NitroFamilyTimeline>,
) {
  /** The family laid out for the size closest to the widget's, preferring ones that fit. */
  fun family(width: Float, height: Float): NitroFamilyTimeline? {
    val fitting = families.filter { it.width <= width + 1 && it.height <= height + 1 }
    val candidates = fitting.ifEmpty { families }
    return candidates.minByOrNull { Math.abs(it.width * it.height - width * height) }
  }

  companion object {
    fun parse(json: String): NitroTimelines {
      val root = JSONObject(json)
      val families = root.getJSONArray("families")
      return NitroTimelines(
        background = root.optStringOrNull("background"),
        backgroundGradient = root.optJSONObject("backgroundGradient"),
        contentMarginsDisabled = root.optBoolean("contentMarginsDisabled", false),
        families = List(families.length()) { NitroFamilyTimeline.parse(families.getJSONObject(it)) },
      )
    }
  }
}

internal class NitroFamilyTimeline(
  val family: String,
  val width: Float,
  val height: Float,
  val reloadPolicy: String,
  val reloadDate: Long?,
  val entries: List<NitroTimelineEntry>,
) {
  /** The last entry whose date has passed, or the first one before any has. */
  fun entry(now: Long): NitroTimelineEntry? = entries.lastOrNull { it.date <= now } ?: entries.firstOrNull()

  /** When the widget should redraw next: the next entry, or the reload date. */
  fun nextUpdate(now: Long): Long? {
    val next = entries.firstOrNull { it.date > now }?.date
    val reload = if (reloadPolicy == "after") reloadDate else null
    return listOfNotNull(next, reload).filter { it > now }.minOrNull()
  }

  companion object {
    fun parse(json: JSONObject): NitroFamilyTimeline {
      val entries = json.getJSONArray("entries")
      return NitroFamilyTimeline(
        family = json.getString("family"),
        width = json.getDouble("width").toFloat(),
        height = json.getDouble("height").toFloat(),
        reloadPolicy = json.getString("reloadPolicy"),
        reloadDate = if (json.isNull("reloadDate")) null else json.getDouble("reloadDate").toLong(),
        entries = List(entries.length()) { NitroTimelineEntry.parse(entries.getJSONObject(it)) },
      )
    }
  }
}

/** One entry: a SwiftUI node table (with optional dark-mode override) which Glance translates. */
internal class NitroTimelineEntry(
  val date: Long,
  val url: String?,
  val nodes: JSONArray,
  val root: Int,
  val darkNodes: JSONArray? = null,
  val darkRoot: Int? = null,
) {
  fun nodesFor(isDark: Boolean): JSONArray = if (isDark && darkNodes != null) darkNodes else nodes

  fun rootFor(isDark: Boolean): Int = if (isDark && darkNodes != null && darkRoot != null) darkRoot else root

  companion object {
    fun parse(json: JSONObject): NitroTimelineEntry {
      val darkNodes = json.optJSONArray("darkNodes")
      val darkRoot = if (json.has("darkRoot") && !json.isNull("darkRoot")) json.optInt("darkRoot", -1) else null
      return NitroTimelineEntry(
        date = json.getDouble("date").toLong(),
        url = json.optStringOrNull("url"),
        nodes = json.getJSONArray("nodes"),
        root = json.getInt("root"),
        darkNodes = darkNodes,
        darkRoot = darkRoot?.takeIf { it >= 0 },
      )
    }
  }
}

internal fun JSONObject.optStringOrNull(name: String): String? = if (isNull(name)) null else optString(name)

internal fun JSONObject.optDoubleOrNull(name: String): Double? = if (isNull(name) || !has(name)) null else optDouble(name)
