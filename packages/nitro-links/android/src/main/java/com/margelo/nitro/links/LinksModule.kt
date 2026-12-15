package com.margelo.nitro.links

import com.margelo.nitroui.runtime.NitroActivity
import com.margelo.nitroui.runtime.NitroActivityInitializer

object LinksModule : NitroActivityInitializer {
  override fun onCreate(activity: NitroActivity) {
    HybridLinking.initialize(activity)
  }
}
