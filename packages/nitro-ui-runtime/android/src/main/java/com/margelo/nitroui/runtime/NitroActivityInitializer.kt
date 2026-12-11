package com.margelo.nitroui.runtime

import android.content.Intent

interface NitroActivityInitializer {
  /** Called on the main thread for each new Activity, before it starts or reattaches JavaScript. */
  fun onCreate(activity: NitroActivity)

  /** Called on the main thread for each intent delivered to a running Activity. The launch intent is kept. */
  fun onNewIntent(activity: NitroActivity, intent: Intent) {}

  /** Called on the main thread when an Activity is destroyed, including for configuration changes. */
  fun onDestroy(activity: NitroActivity) {}
}
