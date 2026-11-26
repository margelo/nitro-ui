package com.margelo.nitro.storage

import android.content.Context
import com.margelo.reactnitro.runtime.NitroActivity
import com.margelo.reactnitro.runtime.NitroActivityInitializer
import com.tencent.mmkv.MMKV

object StorageModule : NitroActivityInitializer {
  override fun onCreate(activity: NitroActivity) {
    initialize(activity)
  }

  /** Initializes storage for hosts that start JavaScript outside NitroActivity. */
  @Synchronized
  fun initialize(context: Context) {
    if (MMKV.getRootDir() != null) return
    val application = context.applicationContext
    MMKV.initialize(application)
  }
}
