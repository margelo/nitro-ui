package com.margelo.nitro.widgets

import android.appwidget.AppWidgetManager
import android.content.ComponentCallbacks
import android.content.Context
import android.content.res.Configuration
import android.os.Build
import android.os.Bundle
import android.text.TextUtils
import android.text.format.DateFormat
import android.view.View
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.Promise
import com.margelo.nitro.core.invoke
import com.margelo.nitro.renderer.AndroidHost
import kotlinx.coroutines.runBlocking
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.Locale
import java.util.TimeZone
import java.util.concurrent.atomic.AtomicBoolean

class HybridAndroidWidgets : HybridAndroidWidgetsSpec() {
  companion object : HybridAndroidWidgetsSpec.Companion {
    @Volatile private var cachedContext: Context? = null
    private val configCallbacksRegistered = AtomicBoolean(false)
    @Volatile private var lastNightMode: Int = Configuration.UI_MODE_NIGHT_UNDEFINED
    @Volatile private var lastLayoutDirection: Int = View.LAYOUT_DIRECTION_LTR

    internal fun initialize(context: Context) {
      val appContext = context.applicationContext
      cachedContext = appContext
      registerConfigurationCallbacks(appContext)
    }

    private val context: Context
      get() = (cachedContext ?: AndroidHost.context.applicationContext.also { cachedContext = it }).also {
        registerConfigurationCallbacks(it)
      }

    private fun registerConfigurationCallbacks(appContext: Context) {
      if (!configCallbacksRegistered.compareAndSet(false, true)) return
      val initial = appContext.resources.configuration
      lastNightMode = initial.uiMode and Configuration.UI_MODE_NIGHT_MASK
      lastLayoutDirection = initial.layoutDirection
      appContext.registerComponentCallbacks(
        object : ComponentCallbacks {
          override fun onConfigurationChanged(newConfig: Configuration) {
            val nightMode = newConfig.uiMode and Configuration.UI_MODE_NIGHT_MASK
            val layoutDirection = newConfig.layoutDirection
            if (nightMode != lastNightMode || layoutDirection != lastLayoutDirection) {
              lastNightMode = nightMode
              lastLayoutDirection = layoutDirection
              NitroGlanceWidgets.updateAll(appContext)
            }
          }

          override fun onLowMemory() = Unit
        },
      )
    }

    override fun setTimelines(kind: String, json: String) {
      NitroWidgetStore.setTimelines(context, kind, json)
      NitroGlanceWidgets.update(context, kind)
    }

    override fun setWidgetTimelines(kind: String, widgetId: Double, json: String) {
      val id = widgetId.toInt()
      NitroWidgetStore.setWidgetTimelines(context, kind, id, json)
      NitroGlanceWidgets.updateWidget(context, kind, id)
    }

    override fun setParameterOptions(kind: String, parameter: String, json: String) {
      NitroWidgetStore.setParameterOptions(context, kind, parameter, json)
    }

    override fun getWidgetConfiguration(kind: String, widgetId: Double): String? =
      NitroWidgetStore.getWidgetConfiguration(context, kind, widgetId.toInt())

    override fun setOnUpdateRequest(listener: Callback<(kind: String) -> Unit>) {
      NitroWidgetStore.setOnUpdateRequest(listener)
    }

    override fun setOnAction(listener: Callback<(json: String) -> Unit>) {
      // Atomically attach the listener and drain queued actions taken while the app wasn't running.
      val queued = NitroWidgetStore.setOnActionAndDrain(context, listener)
      for (event in queued) {
        runCatching { listener(event) }
      }
    }

    override fun setData(kind: String, json: String) {
      NitroWidgetStore.preferences(context).edit().putString(NitroWidgetStore.dataKey(kind), json).apply()
    }

    override fun getData(kind: String): String? =
      NitroWidgetStore.preferences(context).getString(NitroWidgetStore.dataKey(kind), null)

    override fun removeData(kind: String) {
      NitroWidgetStore.preferences(context).edit().remove(NitroWidgetStore.dataKey(kind)).apply()
    }

    override fun getImagesDirectory(): String = imagesDirectory(context).absolutePath

    override fun getURLScheme(): String? = NitroWidgetStore.urlScheme(context)

    override fun getEnvironmentJson(): String = currentEnvironmentJson(context)

    internal fun currentEnvironmentJson(context: Context): String {
      val config = context.resources.configuration
      val isDark = (config.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
      val locale = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N && !config.locales.isEmpty) {
        config.locales[0]
      } else {
        Locale.getDefault()
      }
      val isRtl = TextUtils.getLayoutDirectionFromLocale(locale) == View.LAYOUT_DIRECTION_RTL
      return JSONObject()
        .put("locale", locale.toLanguageTag())
        .put("layoutDirection", if (isRtl) "rtl" else "ltr")
        .put("timeZone", TimeZone.getDefault().id)
        .put("uses24HourClock", DateFormat.is24HourFormat(context))
        .put("colorScheme", if (isDark) "dark" else "light")
        .toString()
    }

    override fun preloadImage(key: String, url: String, maxBytes: Double): Promise<Unit> = Promise.parallel {
      if (!maxBytes.isFinite() || maxBytes <= 0.0) {
        throw IllegalArgumentException("maxBytes must be a positive finite number.")
      }
      val limit = maxBytes.coerceAtMost(Long.MAX_VALUE.toDouble()).toLong()
      val parsed = URL(url)
      val protocol = parsed.protocol.lowercase()
      if (protocol != "https" && protocol != "http") {
        throw IllegalArgumentException("$url must be an http or https URL.")
      }
      val destination = imageFile(context, key)
      val directory = destination.parentFile ?: throw IOException("Couldn't resolve images directory.")
      directory.mkdirs()
      val connection = parsed.openConnection() as? HttpURLConnection
        ?: throw IOException("Opening $url did not produce an HTTP connection.")
      connection.connectTimeout = 15_000
      connection.readTimeout = 30_000
      var temporary: File? = null
      try {
        val status = connection.responseCode
        if (status !in 200..299) throw IOException("Downloading $url failed with status $status.")
        val length = connection.contentLengthLong
        if (length > limit) throw IOException("The image at $url is $length bytes, over the limit of $limit.")
        val temp = File.createTempFile(".download-", ".tmp", directory)
        temporary = temp
        connection.inputStream.use { input ->
          temp.outputStream().use { output ->
            val buffer = ByteArray(16 * 1024)
            var total = 0L
            while (true) {
              val read = input.read(buffer)
              if (read < 0) break
              total += read
              if (total > limit) throw IOException("The image at $url is over the limit of $limit bytes.")
              output.write(buffer, 0, read)
            }
          }
        }
        if (!temp.renameTo(destination)) {
          destination.delete()
          if (!temp.renameTo(destination)) throw IOException("Couldn't store the image for $key.")
        }
        temporary = null
      } finally {
        temporary?.delete()
        connection.disconnect()
      }
    }

    override fun removeImage(key: String) {
      imageFile(context, key).delete()
    }

    override fun getPlacedWidgets(): Array<AndroidPlacedWidget> {
      val manager = AppWidgetManager.getInstance(context)
      return NitroGlanceWidgets.receivers(context).flatMap { (kind, component) ->
        manager.getAppWidgetIds(component).map { id ->
          val options = manager.getAppWidgetOptions(id)
          val width = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH).toDouble()
          val height = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT).toDouble()
          AndroidPlacedWidget(id.toDouble(), kind, width, height)
        }
      }.toTypedArray()
    }

    override fun isPinSupported(): Boolean {
      if (android.os.Build.VERSION.SDK_INT < android.os.Build.VERSION_CODES.O) return false
      return AppWidgetManager.getInstance(context).isRequestPinAppWidgetSupported
    }

    override fun requestPin(kind: String): Promise<Boolean> = Promise.parallel {
      if (android.os.Build.VERSION.SDK_INT < android.os.Build.VERSION_CODES.O) {
        false
      } else {
        val manager = AppWidgetManager.getInstance(context)
        val component = NitroGlanceWidgets.receivers(context).firstOrNull { it.first == kind }?.second
        if (component == null || !manager.isRequestPinAppWidgetSupported) {
          false
        } else {
          val preview = runBlocking { NitroGlanceWidgets.composePreview(context, kind) }
          val extras = preview?.let {
            Bundle().apply { putParcelable(AppWidgetManager.EXTRA_APPWIDGET_PREVIEW, it) }
          }
          manager.requestPinAppWidget(component, extras, null)
        }
      }
    }

    override fun updatePreview(kind: String): Promise<Boolean> = Promise.parallel {
      runBlocking { NitroGlanceWidgets.updatePreview(context, kind) }
    }

    override fun setControlState(kind: String, json: String) {
      NitroWidgetStore.setControlState(context, kind, json)
      NitroTileServices.requestUpdate(context, kind)
    }

    override fun getControlConfiguration(kind: String): String? =
      NitroWidgetStore.getControlConfiguration(context, kind)

    override fun setOnControlRequest(listener: Callback<(kind: String) -> Unit>) {
      NitroWidgetStore.setOnControlRequest(listener)
    }

    override fun setOnControlPerform(listener: Callback<(json: String) -> Unit>) {
      val queued = NitroWidgetStore.setOnControlPerformAndDrain(context, listener)
      for (event in queued) {
        runCatching { listener(event) }
      }
    }

    override fun areLiveActivitiesEnabled(): Boolean = NitroLiveUpdateManager.areEnabled(context)

    override fun startLiveActivity(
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
    ): String = NitroLiveUpdateManager.start(context, kind, title, subtitle, progress, maxProgress, accentColor, url, actionsJson, attributesJson, stateJson)

    override fun updateLiveActivity(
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
      NitroLiveUpdateManager.update(context, id, title, subtitle, progress, maxProgress, actionsJson, stateJson, alertTitle, alertBody)
    }

    override fun endLiveActivity(id: String, stateJson: String?, immediate: Boolean) {
      NitroLiveUpdateManager.end(context, id, stateJson, immediate)
    }

    override fun listLiveActivities(): Array<AndroidLiveActivityRecord> = NitroLiveUpdateManager.list(context)

    private fun imagesDirectory(context: Context) = File(context.filesDir, "NitroWidgetImages")

    // Matches encodeURIComponent, which the JavaScript side uses for the same file name.
    private fun imageFile(context: Context, key: String): File {
      if (key.isEmpty() || key == "." || key == "..") {
        throw IllegalArgumentException("Image key \"$key\" is not valid.")
      }
      val name = URLEncoder.encode(key, "UTF-8").replace("+", "%20").replace("%21", "!").replace("%27", "'")
        .replace("%28", "(").replace("%29", ")").replace("%7E", "~")
      if (name.isEmpty() || name == "." || name == "..") {
        throw IllegalArgumentException("Image key \"$key\" is not valid.")
      }
      val directory = imagesDirectory(context)
      val file = File(directory, name)
      if (file.canonicalFile.parentFile != directory.canonicalFile) {
        throw IllegalArgumentException("Image key \"$key\" resolves outside NitroWidgetImages.")
      }
      return file
    }
  }
}
