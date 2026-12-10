package com.margelo.nitroui.runtime

import android.content.Intent

interface NitroActivityInitializer {
  /** Called on the main thread for each new Activity, before it starts or reattaches JavaScript. */
  fun onCreate(activity: NitroActivity)

  /** Called on the main thread when a running Activity receives a new Intent, such as a deep link. */
  fun onNewIntent(activity: NitroActivity, intent: Intent) {}
}
