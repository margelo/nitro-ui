package com.margelo.nitro.rnnitrosqlite

import androidx.annotation.Keep
import com.margelo.nitro.renderer.AndroidHost

@Keep
internal object DatabaseDirectories {
  @JvmStatic
  fun getDocPath(): String = AndroidHost.context.filesDir.absolutePath

  @JvmStatic
  fun getCachePath(): String = AndroidHost.context.cacheDir.absolutePath
}
