package com.margelo.nitro.widgets

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.Data
import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.margelo.nitroui.runtime.JSRuntime
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull

/**
 * Runs widget updates and queued interactive actions headlessly via WorkManager when the main app
 * process was killed. Boots a short-lived Hermes runtime on the main Looper using the generated
 * `NitroWidgetBundle/widgets.js` asset (falling back to `main.js` if absent), lets async timeline
 * renders and actions finish, and shuts the runtime down cleanly.
 */
class NitroWidgetWorker(appContext: Context, params: WorkerParameters) : CoroutineWorker(appContext, params) {
  override suspend fun doWork(): Result {
    val kind = inputData.getString(KEY_KIND)
    HybridAndroidWidgets.initialize(applicationContext)
    // Initialize optional native modules (such as nitro-mmkv) that normally run in NitroActivity.onCreate.
    runCatching {
      val storage = Class.forName("com.margelo.nitro.storage.StorageModule")
      val instance = storage.getField("INSTANCE").get(null)
      storage.getMethod("initialize", Context::class.java).invoke(instance, applicationContext)
    }

    if (NitroWidgetStore.hasActiveRuntime()) {
      if (kind != null) NitroWidgetStore.requestUpdate(applicationContext, kind)
      return Result.success()
    }

    val assetName = resolveBundleAsset(applicationContext) ?: return Result.success()

    withContext(Dispatchers.Main) {
      if (NitroWidgetStore.hasActiveRuntime()) {
        if (kind != null) NitroWidgetStore.requestUpdate(applicationContext, kind)
        return@withContext
      }
      val startRevision = NitroWidgetStore.revision.value
      var runtime: JSRuntime? = null
      try {
        runtime = JSRuntime(applicationContext)
        runtime.evaluateAsset(applicationContext.assets, assetName)
        if (kind != null) {
          NitroWidgetStore.requestUpdate(applicationContext, kind)
        }
        // Wait for async timeline generation / queued actions to store updated timelines.
        withTimeoutOrNull(8_000L) {
          var lastSeen = startRevision
          var stableTicks = 0
          while (true) {
            delay(150L)
            val current = NitroWidgetStore.revision.value
            val pending = NitroWidgetStore.hasPendingActions(applicationContext)
            if (current != lastSeen) {
              lastSeen = current
              stableTicks = 0
            } else if (current > startRevision && !pending) {
              stableTicks += 1
              if (stableTicks >= 3) break
            }
          }
        }
      } catch (_: Throwable) {
        // Keep stored timelines intact if the headless runtime fails.
      } finally {
        NitroWidgetStore.setOnUpdateRequest(null)
        NitroWidgetStore.setOnActionAndDrain(applicationContext, null)
        NitroWidgetStore.setOnControlRequest(null)
        NitroWidgetStore.setOnControlPerformAndDrain(applicationContext, null)
        runCatching { runtime?.close() }
      }
    }

    return Result.success()
  }

  companion object {
    private const val KEY_KIND = "nitro.widget.kind"
    private const val WORK_PREFIX = "nitro-widget-refresh-"

    fun enqueue(context: Context, kind: String) {
      runCatching {
        val request = OneTimeWorkRequestBuilder<NitroWidgetWorker>()
          .setInputData(Data.Builder().putString(KEY_KIND, kind).build())
          .build()
        WorkManager.getInstance(context.applicationContext)
          .enqueueUniqueWork("$WORK_PREFIX$kind", ExistingWorkPolicy.REPLACE, request)
      }
    }

    private fun resolveBundleAsset(context: Context): String? {
      val candidates = listOf("NitroWidgetBundle/widgets.js", "main.js")
      for (candidate in candidates) {
        val exists = runCatching { context.assets.open(candidate).use { true } }.getOrDefault(false)
        if (exists) return candidate
      }
      return null
    }
  }
}
