package com.margelo.nitroui.runtime

import android.content.ComponentCallbacks2
import android.os.Build
import android.os.Bundle
import android.util.Log
import android.view.View
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AppCompatActivity
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.core.view.doOnLayout
import androidx.fragment.app.FragmentContainerView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.ViewModelProvider
import com.margelo.nitro.renderer.AndroidHost
import com.margelo.nitro.renderer.HybridApplication

/** Hosts a JS application whose runtime survives Activity recreation. */
open class NitroActivity : AppCompatActivity() {
  internal lateinit var session: NitroSession
  protected open val bundleAsset = "main.js"
  private val reloadOnStart = LifecycleEventObserver { _, event ->
    if (event == Lifecycle.Event.ON_START) reload()
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    val splashScreen = installSplashScreen()
    // The retained JS session owns controllers and rebuilds their Fragment hosts.
    // After process death there is no runtime, so JS reconstructs the application.
    super.onCreate(null)
    enableEdgeToEdge()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      splashScreen.setOnExitAnimationListener { splashView -> splashView.remove() }
    }
    for (initializer in activityInitializers) initializer.onCreate(this)
    // Library loads are serialized, so this starts after the initializers have loaded theirs.
    RuntimeLibrary.preload()
    session = ViewModelProvider(this)[NitroSession::class.java]
    // With no bundle on the way, a Debug build shows the dev launcher or an error, and the splash screen would cover it.
    splashScreen.setKeepOnScreenCondition {
      val window = session.window
      if (window == null) BuildConfig.DEBUG == false || DevServerStart.isLoading
      else window.shouldKeepSplashScreen()
    }
    val container = FragmentContainerView(this)
    container.id = View.generateViewId()
    setContentView(container)
    container.doOnLayout {
      AndroidHost.attach(this, ::reload)
      val window = session.window
      if (window != null) {
        window.makeKeyAndVisible()
        session.runtime?.setActive(true)
      } else if (borrow() == false) start()
    }
  }

  private fun start() {
    if (NitroApplication.loadsFromDevServer) DevServerStart.start(this) else startBundled()
  }

  private fun startBundled() {
    val borrowed = session.borrowed
    session.close()
    if (borrowed) {
      // A reload replaces the runtime for the whole process, so the application starts the next one.
      NitroApplication.restart()
      borrow()
      return
    }
    val runtime = JSRuntime(this)
    session.runtime = runtime
    session.bundleAsset = bundleAsset
    runtime.evaluateAsset(applicationContext.assets, bundleAsset)
    showWindow()
  }

  /** Shows the window in the runtime NitroApplication started, which has run the bundle. */
  private fun borrow(): Boolean {
    val running = NitroApplication.bundleAsset
    if (running != null && running != bundleAsset) {
      Log.w("NitroUI", "NitroApplication runs $running and this Activity runs $bundleAsset, so its runtime stops.")
      NitroApplication.stop()
      return false
    }
    val runtime = NitroApplication.lend(session) ?: return false
    session.runtime = runtime
    session.bundleAsset = bundleAsset
    showWindow()
    return true
  }

  private fun showWindow() {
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
    // Starting closes the old runtime, after a Debug app has started downloading its next scripts.
    start()
  }

  override fun onDestroy() {
    session.runtime?.setActive(false)
    super.onDestroy()
    // The session ends before or during super.onDestroy(), depending on the Android version.
    val returned = session.returned
    // A runtime that went back to NitroApplication keeps its root callback and listeners.
    AndroidHost.detach(this, isChangingConfigurations || returned)
    if (returned) NitroApplication.resume()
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
