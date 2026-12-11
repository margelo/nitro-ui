package com.margelo.nitro.links

import android.content.Intent
import com.margelo.nitroui.runtime.NitroActivity
import com.margelo.nitroui.runtime.NitroActivityInitializer

object LinksModule : NitroActivityInitializer {
  override fun onCreate(activity: NitroActivity) {
    HybridLinking.initialize(activity)
    HybridLinking.attachActivity(activity)
    // A restored Activity keeps its old intent, whose link the app has already received. Mark it like a reopen from Recents.
    if (activity.isRestoredWithoutRuntime) activity.intent.addFlags(Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY)
  }

  override fun onNewIntent(activity: NitroActivity, intent: Intent) {
    // A link that reopens a killed app arrives here before JavaScript can listen, so it becomes the initial URL.
    if (activity.isRestoredWithoutRuntime && !HybridLinking.isLoaded && intent.data != null) activity.intent = intent
    HybridLinking.onNewIntent(intent)
  }

  override fun onDestroy(activity: NitroActivity) {
    HybridLinking.detachActivity(activity)
  }
}
