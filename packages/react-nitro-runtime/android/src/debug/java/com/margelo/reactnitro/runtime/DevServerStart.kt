package com.margelo.reactnitro.runtime

import android.os.Handler
import android.util.Log
import com.facebook.jni.CppException
import com.margelo.nitro.dev.DevBundleLoad
import com.margelo.nitro.dev.DevErrors
import com.margelo.nitro.dev.DevSession
import com.margelo.nitro.renderer.HybridApplication

private const val LOG_TAG = "ReactNitroDev"

/** Loads Debug JavaScript from the dev server. Release builds compile an empty copy, so they contain no dev tools. */
internal object DevServerStart {
  private var loadGeneration = 0

  fun start(activity: NitroActivity) {
    loadGeneration += 1
    val generation = loadGeneration
    val serverURL = DevSession.nextServer()
    val directory = activity.cacheDir.resolve("dev-server")
    DevSession.downloads.execute {
      val result = runCatching { DevSession.download(serverURL, directory) }
      activity.runOnUiThread {
        // A reload or a recreated Activity starts its own load.
        if (activity.isDestroyed || generation != loadGeneration) return@runOnUiThread
        result.fold({ load -> runScripts(activity, load) }, { error -> retry(activity, serverURL, error) })
      }
    }
  }

  private fun runScripts(activity: NitroActivity, load: DevBundleLoad) {
    val runtime = JSRuntime(activity)
    activity.session.runtime = runtime
    DevSession.prepare(load.serverURL)
    runtime.evaluateFile(load.client.absolutePath, "${load.serverURL}/client.js")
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
  }

  private fun retry(activity: NitroActivity, serverURL: String, error: Throwable) {
    Log.e(LOG_TAG, "Could not load JavaScript from $serverURL. Retrying in a second.", error)
    val generation = loadGeneration
    val handler = Handler(activity.mainLooper)
    handler.postDelayed({ if (activity.isDestroyed == false && generation == loadGeneration) start(activity) }, 1_000)
  }
}
