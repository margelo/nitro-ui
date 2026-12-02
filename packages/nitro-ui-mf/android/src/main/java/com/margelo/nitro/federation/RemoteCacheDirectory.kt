package com.margelo.nitro.federation

import android.content.Context
import com.margelo.nitroui.runtime.NitroActivity
import com.margelo.nitroui.runtime.NitroActivityInitializer
import java.io.File

/** Finds the app's files directory, which the remote cache needs a Context for. */
object RemoteCacheDirectory : NitroActivityInitializer {
  @Volatile
  private var root: File? = null

  override fun onCreate(activity: NitroActivity) {
    initialize(activity)
  }

  /** Sets up the cache for hosts that start JavaScript outside NitroActivity. */
  fun initialize(context: Context) {
    root = File(context.applicationContext.noBackupFilesDir, "nitro-ui-mf/remotes")
  }

  internal fun root(): File {
    val directory = root
    if (directory == null) {
      throw IllegalStateException("The remote cache has no directory. Call RemoteCacheDirectory.initialize(context) before starting JavaScript.")
    }

    return directory
  }
}
