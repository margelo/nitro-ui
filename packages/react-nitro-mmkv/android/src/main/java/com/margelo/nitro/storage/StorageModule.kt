package com.margelo.nitro.storage

import android.content.Context
import com.tencent.mmkv.MMKV

object StorageModule {
  /** Call from the Android host before executing JavaScript that uses Storage. */
  @Synchronized
  fun initialize(context: Context) {
    if (MMKV.getRootDir() != null) return
    val application = context.applicationContext
    MMKV.initialize(application)
  }
}
