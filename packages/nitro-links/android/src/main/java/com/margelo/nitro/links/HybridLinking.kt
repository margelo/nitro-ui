package com.margelo.nitro.links

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.Promise
import com.margelo.nitro.core.invoke

class HybridLinking : HybridLinkingSpec() {
  companion object : HybridLinkingSpec.Companion {
    private lateinit var context: Context
    private var onURL: Callback<(url: String) -> Unit>? = null
    private const val DELIVERED = "com.margelo.nitro.links.DELIVERED"
    private var pendingURL: String? = null

    /** Receives a deep link from the Activity's Intent, on launch and while running. */
    internal fun receive(intent: Intent?) {
      if (intent == null || intent.action != Intent.ACTION_VIEW) return
      val url = intent.dataString ?: return
      // An Activity recreated in the same process, such as after a rotation, gets back the same
      // Intent object, so the mark survives. A new launch, even of the same URL, has a fresh Intent.
      if (intent.getBooleanExtra(DELIVERED, false)) return
      // Reopening from Recents replays the task's base Intent in a fresh copy without the mark.
      // That link was already handled when it was tapped, so don't navigate to it again.
      if ((intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return
      intent.putExtra(DELIVERED, true)
      val listener = onURL
      if (listener != null) {
        pendingURL = null
        listener(url)
      } else {
        pendingURL = url
      }
    }

    override fun setOnURL(onURL: Callback<(url: String) -> Unit>?) {
      this.onURL = onURL
      val url = pendingURL
      if (onURL != null && url != null) {
        pendingURL = null
        onURL(url)
      }
    }

    internal fun initialize(context: Context) {
      this.context = context.applicationContext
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
