package com.margelo.nitro.links

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.nfc.NfcAdapter
import android.provider.Settings
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.Promise
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.core.callOnUI
import java.lang.ref.WeakReference
import java.util.WeakHashMap

class HybridLinking : HybridLinkingSpec(), AutoCloseable {
  private val listeners = mutableMapOf<Int, Callback<(String) -> Unit>>()
  private var nextId = 0

  init {
    RuntimeResources.register(this)
    instances[this] = Unit
  }

  override fun addOnURLReceivedListener(listener: Callback<(String) -> Unit>): ListenerSubscription {
    val id = nextId++
    listeners[id] = listener
    val remove: Callback<() -> Unit> =
      Callback.native {
        listeners.remove(id)
        Unit
      }
    return ListenerSubscription(remove)
  }

  override fun close() = dispose()

  override fun dispose() {
    RuntimeResources.unregister(this)
    instances.remove(this)
    listeners.clear()
    super.dispose()
  }

  companion object : HybridLinkingSpec.Companion {
    private lateinit var context: Context
    private var activity = WeakReference<Activity>(null)
    private val instances = WeakHashMap<HybridLinking, Unit>()

    /** Whether JavaScript has loaded Linking. */
    internal val isLoaded get() = instances.isNotEmpty()

    internal fun initialize(context: Context) {
      this.context = context.applicationContext
    }

    /** Called before the Activity starts or reattaches JavaScript. */
    internal fun attachActivity(activity: Activity) {
      this.activity = WeakReference(activity)
    }

    internal fun detachActivity(activity: Activity) {
      if (this.activity.get() === activity) this.activity.clear()
    }

    /** Called by the host for each new intent without replacing the launch intent. */
    internal fun onNewIntent(intent: Intent) {
      val url = linkOf(intent) ?: return
      val current = instances.keys.toList().flatMap { it.listeners.values.toList() }
      for (listener in current) listener.callOnUI(url)
    }

    private fun linkOf(intent: Intent?): String? {
      if (intent == null) return null
      if (intent.action != Intent.ACTION_VIEW && intent.action != NfcAdapter.ACTION_NDEF_DISCOVERED) return null
      return intent.dataString
    }

    override fun constructor() = HybridLinking()

    override fun getInitialURL(): Promise<String?> {
      // Reopening the app from Recents replays the intent that first started the task, including its old link.
      val launchIntent = activity.get()?.intent?.takeIf { it.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY == 0 }
      return Promise.resolved(linkOf(launchIntent))
    }

    override fun canOpenURL(url: String): Promise<Boolean> {
      if (url.isEmpty()) return Promise.rejected(IllegalArgumentException("$url is not a valid URL."))
      val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url))
      return Promise.resolved(intent.resolveActivity(context.packageManager) != null)
    }

    override fun openSettings(): Promise<Unit> {
      val activity = activity.get() ?: return Promise.rejected(IllegalStateException("No Activity is attached."))
      return try {
        val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${context.packageName}"))
        intent.addCategory(Intent.CATEGORY_DEFAULT)
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_HISTORY or Intent.FLAG_ACTIVITY_EXCLUDE_FROM_RECENTS)
        activity.startActivity(intent)
        Promise.resolved(Unit)
      } catch (error: ActivityNotFoundException) {
        Promise.rejected(IllegalArgumentException("Could not open the Settings.", error))
      }
    }

    override fun openURL(url: String): Promise<Unit> {
      val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url).normalizeScheme())
      // The application context has no task of its own to open the other app in.
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      return try {
        context.startActivity(intent)
        Promise.resolved(Unit)
      } catch (error: ActivityNotFoundException) {
        Promise.rejected(IllegalArgumentException("No app could open $url.", error))
      }
    }
  }
}
