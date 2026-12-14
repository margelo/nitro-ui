package com.margelo.nitroui.runtime

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.util.Log
import com.margelo.nitro.renderer.AndroidHost
import com.margelo.nitro.renderer.HybridWindow

private const val TAG = "NitroUI"

/**
 * Runs the application's JavaScript for the process instead of for one Activity, so a service can start it
 * while the app is closed. Each [NitroActivity] shows its window in that runtime, which keeps running after
 * the Activity is gone, until [stop].
 *
 * Without an Activity nothing tells the runtime about memory pressure, so it frees memory only when it collects
 * garbage on its own.
 */
object NitroApplication {
  private val main = Handler(Looper.getMainLooper())
  private var runtime: JSRuntime? = null
  private var application: Context? = null
  private var borrower: NitroSession? = null

  /** The asset the runtime started here runs. */
  internal var bundleAsset: String? = null
    private set

  // Debug builds load JavaScript from the dev server through their Activity. Tests run the bundled start.
  internal var loadsFromDevServer = BuildConfig.DEBUG

  /** Whether the application's JavaScript is running, in a runtime started here or by an Activity. Read it on the main Looper. */
  val isRunning: Boolean
    get() = runtime != null || NitroSession.running != null

  /**
   * Runs [bundleAsset] in a new runtime on the main Looper, from any thread. While an Activity runs that
   * bundle, its runtime becomes the application's instead and outlives the Activity. Does nothing while the
   * runtime started here is running, and in Debug builds, whose JavaScript comes from the dev server.
   */
  fun start(context: Context, bundleAsset: String = "main.js") {
    val application =
      checkNotNull(context.applicationContext) { "Start NitroApplication with a Context that has an Application." }
    if (Looper.myLooper() !== Looper.getMainLooper()) {
      main.post { start(application, bundleAsset) }
      return
    }
    if (loadsFromDevServer) {
      Log.w(TAG, "NitroApplication.start does nothing in a Debug build. Open the app to load JavaScript from the dev server.")
      return
    }
    val session = NitroSession.running
    if (runtime != null) {
      val running = this.bundleAsset
      if (running != bundleAsset) Log.w(TAG, "NitroApplication runs $running, so start does not run $bundleAsset.")
      return
    }
    if (session == null) run(application, bundleAsset) else adopt(application, session, bundleAsset)
  }

  /** Takes over the runtime an Activity started, so it outlives that Activity too. */
  private fun adopt(application: Context, session: NitroSession, bundleAsset: String) {
    if (session.bundleAsset != bundleAsset) {
      Log.w(TAG, "The Activity runs ${session.bundleAsset}, so NitroApplication.start does not run $bundleAsset.")
      return
    }
    runtime = session.runtime
    this.application = application
    this.bundleAsset = bundleAsset
    borrower = session
    session.borrowed = true
    session.returned = false
  }

  /**
   * Closes the application's runtime, from any thread. While an Activity shows its window, the runtime
   * stays and ends with that Activity instead, unless [start] is called again.
   */
  fun stop() {
    if (Looper.myLooper() !== Looper.getMainLooper()) {
      main.post(::stop)
      return
    }
    val session = borrower
    if (session == null) {
      close()
      return
    }
    session.borrowed = false
    borrower = null
    runtime = null
    bundleAsset = null
  }

  private fun run(application: Context, bundleAsset: String) {
    AndroidHost.attachApplication(application)
    val created = JSRuntime(application)
    // JavaScript can ask for a start while the bundle runs, so the runtime is known before then.
    runtime = created
    this.application = application
    this.bundleAsset = bundleAsset
    try {
      created.evaluateAsset(application.assets, bundleAsset)
    } catch (error: Throwable) {
      close()
      throw error
    }
  }

  private fun close() {
    val closing = runtime ?: return
    runtime = null
    bundleAsset = null
    closing.setActive(false)
    AndroidHost.clearSession()
    closing.close()
  }

  /** Lends the runtime to the session of the Activity that shows its window. */
  internal fun lend(session: NitroSession): JSRuntime? {
    val lent = runtime
    if (lent == null || borrower != null) return null
    borrower = session
    session.borrowed = true
    session.returned = false
    return lent
  }

  /** Takes the runtime back from a session that ended, and closes the window its Activity showed. */
  internal fun giveBack(window: HybridWindow?) {
    borrower = null
    window?.close()
  }

  /** Lets JavaScript run again once the Activity that borrowed the runtime is detached. */
  internal fun resume() {
    if (borrower != null) return
    val resumed = runtime ?: return
    resumed.setActive(true)
    // JavaScript unmounts the closed window's root first. Collecting right after releases its native views.
    main.post { if (runtime === resumed) resumed.handleMemoryPressure() }
  }

  /** Runs the bundle again in a new runtime, for a reload. */
  internal fun restart() {
    val context = checkNotNull(application)
    val asset = checkNotNull(bundleAsset)
    close()
    run(context, asset)
  }
}
