package com.margelo.reactnitro.runtime

import com.facebook.jni.CppException
import com.margelo.nitro.dev.DevBundleLoad
import com.margelo.nitro.dev.DevErrors
import com.margelo.nitro.dev.DevSession
import com.margelo.nitro.renderer.HybridApplication

/** Loads Debug JavaScript from the dev server. Release builds compile an empty copy, so they contain no dev tools. */
internal object DevServerStart {
  private var loadGeneration = 0

  fun start(activity: NitroActivity) {
    loadGeneration += 1
    DevSession.showLauncher(activity.cacheDir) { serverURL, useSavedBundle -> load(activity, serverURL, useSavedBundle) }
  }

  private fun load(activity: NitroActivity, serverURL: String, useSavedBundle: Boolean) {
    loadGeneration += 1
    val generation = loadGeneration
    DevSession.hideLauncher()
    DevSession.downloads.execute {
      val result = runCatching { DevSession.load(serverURL, useSavedBundle) }
      activity.runOnUiThread {
        // A reload or a recreated Activity starts its own load.
        if (activity.isDestroyed || generation != loadGeneration) return@runOnUiThread
        result.fold({ load -> runScripts(activity, load) }) { error ->
          // The launcher opens first so the error sheet shows on top of it.
          start(activity)
          DevErrors.showLoadError(error.toString(), "Dev Server Error")
        }
      }
    }
  }

  private fun runScripts(activity: NitroActivity, load: DevBundleLoad) {
    val runtime = JSRuntime(activity)
    activity.session.runtime = runtime
    DevSession.prepare(load.serverURL, load is DevBundleLoad.Ready && load.fromCache)
    try {
      runtime.evaluateFile(load.client.absolutePath, "${load.serverURL}/client.js")
    } catch (error: CppException) {
      // The failed runtime has to close on the main thread, not when the garbage collector frees it.
      activity.session.close()
      // The launcher opens first so the error sheet shows on top of it.
      start(activity)
      DevErrors.showLoadError(checkNotNull(error.message), "Dev Client Error")
      return
    }
    when (load) {
      is DevBundleLoad.BuildError -> DevErrors.showBuildError(load.message, load.title)
      is DevBundleLoad.Ready -> runApp(activity, runtime, load)
    }
  }

  private fun runApp(activity: NitroActivity, runtime: JSRuntime, load: DevBundleLoad.Ready) {
    try {
      runtime.evaluateFile(load.app.absolutePath, "${load.serverURL}/app.js")
    } catch (error: CppException) {
      // The dev client stays connected and reloads once the app is fixed.
      DevErrors.show(checkNotNull(error.message), "Bundle Error")
      return
    }
    DevSession.markAppLoaded()
    val window = HybridApplication.createWindow()
    activity.session.window = window
    window.makeKeyAndVisible()
    DevSession.save(load)
  }
}
