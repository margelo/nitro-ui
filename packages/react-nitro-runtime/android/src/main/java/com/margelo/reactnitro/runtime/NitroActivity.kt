package com.margelo.reactnitro.runtime

import android.content.ComponentCallbacks2
import android.content.pm.ApplicationInfo
import android.os.Bundle
import android.os.Handler
import android.util.Log
import android.view.View
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.core.view.doOnLayout
import androidx.fragment.app.FragmentActivity
import androidx.fragment.app.FragmentContainerView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.ViewModelProvider
import com.facebook.jni.CppException
import com.margelo.nitro.dev.DevBundleLoad
import com.margelo.nitro.dev.DevSession
import com.margelo.nitro.renderer.AndroidHost
import com.margelo.nitro.renderer.HybridApplication

private const val DEV_LOG_TAG = "ReactNitroDev"

/** Hosts a JS application whose runtime survives Activity recreation. */
open class NitroActivity : FragmentActivity() {
  private lateinit var session: NitroSession
  private var loadGeneration = 0
  protected open val bundleAsset = "main.js"
  private val reloadOnStart = LifecycleEventObserver { _, event ->
    if (event == Lifecycle.Event.ON_START) reload()
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    val splashScreen = installSplashScreen()
    // The retained JS session owns controllers and rebuilds their Fragment hosts.
    // After process death there is no runtime, so JS reconstructs the application.
    super.onCreate(null)
    session = ViewModelProvider(this)[NitroSession::class.java]
    splashScreen.setKeepOnScreenCondition {
      val window = session.window
      window == null || window.shouldKeepSplashScreen()
    }
    val container = FragmentContainerView(this)
    container.id = View.generateViewId()
    setContentView(container)
    container.doOnLayout {
      AndroidHost.attach(this, ::reload)
      val window = session.window
      if (window == null) start()
      else {
        session.runtime?.updateDisplayScale(this)
        window.makeKeyAndVisible()
        session.runtime?.setActive(true)
      }
    }
  }

  private fun start() {
    val debuggable = applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0
    if (debuggable) startFromDevServer() else startBundled()
  }

  private fun startFromDevServer() {
    loadGeneration += 1
    val generation = loadGeneration
    val serverURL = DevSession.nextServer()
    val directory = cacheDir.resolve("dev-server")
    DevSession.downloads.execute {
      val result = runCatching { DevSession.download(serverURL, directory) }
      runOnUiThread {
        // A reload or a recreated Activity starts its own load.
        if (isDestroyed || generation != loadGeneration) return@runOnUiThread
        result.fold(::runScripts, { error -> retryDevServer(serverURL, error) })
      }
    }
  }

  private fun runScripts(load: DevBundleLoad) {
    val runtime = JSRuntime(this)
    session.runtime = runtime
    DevSession.prepare(load.serverURL)
    runtime.evaluateFile(load.client.absolutePath, "${load.serverURL}/client.js")
    when (load) {
      is DevBundleLoad.BuildError -> Log.e(DEV_LOG_TAG, "${load.title}: ${load.message}")
      is DevBundleLoad.Ready -> runApp(runtime, load)
    }
  }

  private fun runApp(runtime: JSRuntime, load: DevBundleLoad.Ready) {
    try {
      runtime.evaluateFile(load.app.absolutePath, "${load.serverURL}/app.js")
    } catch (error: CppException) {
      // The dev client stays connected and reloads once the app is fixed.
      Log.e(DEV_LOG_TAG, "The app threw while starting.", error)
      return
    }
    DevSession.markAppLoaded()
    val window = HybridApplication.createWindow()
    session.window = window
    window.makeKeyAndVisible()
  }

  private fun retryDevServer(serverURL: String, error: Throwable) {
    Log.e(DEV_LOG_TAG, "Could not load JavaScript from $serverURL. Retrying in a second.", error)
    val generation = loadGeneration
    val handler = Handler(mainLooper)
    handler.postDelayed({ if (isDestroyed == false && generation == loadGeneration) startFromDevServer() }, 1_000)
  }

  private fun startBundled() {
    val source = filesDir.resolve(bundleAsset)
    assets.open(bundleAsset).use { input ->
      source.outputStream().use { output -> input.copyTo(output) }
    }
    val runtime = JSRuntime(this)
    session.runtime = runtime
    runtime.evaluateFile(source.absolutePath)
    val window = HybridApplication.createWindow()
    session.window = window
    window.makeKeyAndVisible()
  }

  private fun reload() {
    // Fragments can't change once the Activity has saved its state, so a reload in the background waits for its next start.
    if (supportFragmentManager.isStateSaved) {
      lifecycle.addObserver(reloadOnStart)
      return
    }
    lifecycle.removeObserver(reloadOnStart)
    session.runtime?.setActive(false)
    for (fragment in supportFragmentManager.fragments) {
      val transaction = supportFragmentManager.beginTransaction()
      transaction.remove(fragment)
      transaction.commitNow()
    }
    session.close()
    start()
  }

  override fun onDestroy() {
    session.runtime?.setActive(false)
    super.onDestroy()
    AndroidHost.detach(this, isChangingConfigurations)
  }

  override fun onTrimMemory(level: Int) {
    super.onTrimMemory(level)
    if (level >= ComponentCallbacks2.TRIM_MEMORY_RUNNING_LOW)
      session.runtime?.handleMemoryPressure()
  }

  override fun onLowMemory() {
    super.onLowMemory()
    session.runtime?.handleMemoryPressure()
  }
}
