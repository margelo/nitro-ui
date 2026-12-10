package com.margelo.nitro.widgets

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService
import androidx.annotation.RequiresApi
import org.json.JSONObject
import java.lang.ref.WeakReference
import java.util.concurrent.ConcurrentHashMap

/**
 * Base Android Quick Settings tile backing a `defineControl` declaration.
 * `nitro-ui prepare` generates one subclass per `*.control.ts` file and declares it in the manifest.
 */
@RequiresApi(Build.VERSION_CODES.N)
abstract class NitroTileService(val kind: String, val isToggle: Boolean) : TileService() {
  override fun onStartListening() {
    super.onStartListening()
    HybridAndroidWidgets.initialize(this)
    NitroTileServices.registerActive(kind, this)
    applyStoredState()
    NitroWidgetStore.requestControlUpdate(this, kind)
  }

  override fun onStopListening() {
    NitroTileServices.unregisterActive(kind, this)
    super.onStopListening()
  }

  override fun onClick() {
    super.onClick()
    HybridAndroidWidgets.initialize(this)
    val stored = NitroWidgetStore.getControlState(this, kind)
      ?.let { runCatching { JSONObject(it) }.getOrNull() }
      ?: JSONObject()
    val currentOn = stored.optBoolean("isOn", false)
    val nextValue: Boolean? = if (isToggle) !currentOn else null
    if (isToggle && nextValue != null) {
      stored.put("isOn", nextValue)
      NitroWidgetStore.setControlState(this, kind, stored.toString())
      applyStoredState()
    }
    NitroWidgetStore.recordControlPerform(this, kind, nextValue)
  }

  internal fun applyStoredState() {
    val tile = qsTile ?: return
    val stored = NitroWidgetStore.getControlState(this, kind)
      ?.let { runCatching { JSONObject(it) }.getOrNull() }
    val title = stored?.optStringOrNull("title")
    if (!title.isNullOrEmpty()) {
      tile.label = title
    }
    val status = stored?.optStringOrNull("status")
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      tile.subtitle = status
    }
    tile.state = if (isToggle) {
      if (stored?.optBoolean("isOn", false) == true) Tile.STATE_ACTIVE else Tile.STATE_INACTIVE
    } else {
      Tile.STATE_INACTIVE
    }
    tile.updateTile()
  }
}

internal object NitroTileServices {
  private val activeTiles = ConcurrentHashMap<String, WeakReference<NitroTileService>>()
  private val mainHandler = Handler(Looper.getMainLooper())

  fun registerActive(kind: String, service: NitroTileService) {
    activeTiles[kind] = WeakReference(service)
  }

  fun unregisterActive(kind: String, service: NitroTileService) {
    val existing = activeTiles[kind]?.get()
    if (existing === service) activeTiles.remove(kind)
  }

  fun requestUpdate(context: Context, kind: String) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N) return
    val active = activeTiles[kind]?.get()
    if (active != null) {
      mainHandler.post { runCatching { active.applyStoredState() } }
    }
    val component = findService(context, kind) ?: return
    runCatching { TileService.requestListeningState(context.applicationContext, component) }
  }

  private fun findService(context: Context, kind: String): ComponentName? {
    val intent = Intent(TileService.ACTION_QS_TILE).setPackage(context.packageName)
    val services = context.packageManager.queryIntentServices(intent, PackageManager.MATCH_DISABLED_COMPONENTS)
    for (resolved in services) {
      val className = resolved.serviceInfo?.name ?: continue
      val instance = runCatching { Class.forName(className).getDeclaredConstructor().newInstance() }.getOrNull()
      if (instance is NitroTileService && instance.kind == kind) {
        return ComponentName(context.packageName, className)
      }
    }
    return null
  }
}
