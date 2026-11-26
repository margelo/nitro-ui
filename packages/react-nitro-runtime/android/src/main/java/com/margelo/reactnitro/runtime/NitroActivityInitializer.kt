package com.margelo.reactnitro.runtime

interface NitroActivityInitializer {
  /** Called on the main thread for each new Activity, before it starts or reattaches JavaScript. */
  fun onCreate(activity: NitroActivity)
}
