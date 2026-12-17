package com.margelo.nitro.links

import android.content.Intent
import com.margelo.nitroui.runtime.NitroActivity
import com.margelo.nitroui.runtime.NitroActivityInitializer

object LinksModule : NitroActivityInitializer {
  override fun onCreate(activity: NitroActivity) {
    HybridLinking.initialize(activity)
    HybridLinking.receive(activity.intent)
  }

  override fun onNewIntent(activity: NitroActivity, intent: Intent) {
    HybridLinking.receive(intent)
  }
}
