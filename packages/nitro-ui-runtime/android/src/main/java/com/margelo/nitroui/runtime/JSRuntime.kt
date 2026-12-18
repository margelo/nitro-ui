package com.margelo.nitroui.runtime

import android.content.Context
import android.content.res.AssetManager
import android.os.Looper
import com.facebook.jni.HybridData
import com.facebook.soloader.nativeloader.NativeLoader
import com.facebook.soloader.nativeloader.SystemDelegate
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.networking.HybridNetworking
import java.util.concurrent.ExecutionException
import java.util.concurrent.Future
import java.util.concurrent.FutureTask
import kotlin.concurrent.thread

/** A Hermes runtime confined to Android's main Looper. Close it when its session ends. */
class JSRuntime private constructor(context: Context, adopted: Boolean) : AutoCloseable {
  private val mHybridData: HybridData

  constructor(context: Context) : this(context, adopted = true)

  init {
    if (adopted) checkMainThread()
    HybridNetworking.initialize(context)
    mHybridData = initHybrid()
    if (adopted) RuntimeResources.setActive(true)
  }

  /** Moves a runtime made by [prepare] to the main Looper, once the thread that made it is done with it. */
  internal fun adopt() {
    checkMainThread()
    adoptNative()
    RuntimeResources.setActive(true)
  }

  /** Runs the file at [path], naming it [sourceURL] in stack traces. */
  fun evaluateFile(path: String, sourceURL: String = path): String {
    checkMainThread()
    check(mHybridData.isValid) { "The JavaScript runtime is closed." }
    return evaluateFileNative(path, sourceURL)
  }

  /** Runs the asset [name] from [assets], mapped from the APK when it is stored uncompressed. */
  fun evaluateAsset(assets: AssetManager, name: String, sourceURL: String = "app:///$name"): String {
    checkMainThread()
    check(mHybridData.isValid) { "The JavaScript runtime is closed." }
    return evaluateAssetNative(assets, name, sourceURL)
  }

  internal fun setActive(active: Boolean) {
    checkMainThread()
    if (mHybridData.isValid) {
      setActiveNative(active)
      RuntimeResources.setActive(active)
    }
  }

  internal fun handleMemoryPressure() {
    checkMainThread()
    if (mHybridData.isValid) handleMemoryPressureNative()
  }

  override fun close() {
    checkMainThread()
    if (!mHybridData.isValid) return
    RuntimeResources.close()
    mHybridData.resetNative()
  }

  private fun checkMainThread() {
    val current = Looper.myLooper()
    val main = Looper.getMainLooper()
    check(current === main) { "Access JSRuntime on the main Looper." }
  }

  private external fun setActiveNative(active: Boolean)

  private external fun adoptNative()

  private external fun handleMemoryPressureNative()

  private external fun initHybrid(): HybridData

  private external fun evaluateFileNative(path: String, sourceURL: String): String

  private external fun evaluateAssetNative(assets: AssetManager, name: String, sourceURL: String): String

  companion object {
    init {
      RuntimeLibrary.load()
    }

    /**
     * Makes a runtime on the calling thread, which may be any thread. It runs no JavaScript of the app, and the main
     * Looper must [adopt] it before using it.
     */
    internal fun prepare(context: Context) = JSRuntime(context, adopted = false)
  }
}

/** Loads the native runtime once. A failed load is retried, so the runtime's creator sees its error. */
internal object RuntimeLibrary {
  private val library = lazy {
    NativeLoader.initIfUninitialized(SystemDelegate())
    System.loadLibrary("NitroUIRuntime")
  }
  // Only accessed on the main thread.
  private var preparedRuntime: Future<JSRuntime?>? = null

  fun load() = library.value

  /**
   * Starts loading the library in the background, so creating the first runtime does not wait for it. With
   * [prepareRuntime], that thread then also makes the runtime, while the main thread starts the Activity.
   */
  fun preload(context: Context, prepareRuntime: Boolean) {
    val prepare = prepareRuntime && preparedRuntime == null
    if (library.isInitialized() && !prepare) return
    // NativeLoader initialization is not thread-safe, so only the library load leaves this thread.
    NativeLoader.initIfUninitialized(SystemDelegate())
    val application = context.applicationContext
    val task = FutureTask<JSRuntime?> {
      library.value
      if (prepare) JSRuntime.prepare(application) else null
    }
    if (prepare) preparedRuntime = task
    thread(name = "NitroUILibrary") { task.run() }
  }

  /** Takes the runtime that [preload] made, or returns null when there is none or making it failed. */
  fun takePreparedRuntime(): JSRuntime? {
    val future = preparedRuntime ?: return null
    preparedRuntime = null
    val runtime =
      try {
        future.get()
      } catch (_: ExecutionException) {
        // Making a runtime on the main thread reports the failure, if it fails again.
        null
      } ?: return null
    runtime.adopt()
    return runtime
  }
}

/** Public entry point for native modules whose JNI symbols live in `libNitroUIRuntime.so`. */
object NitroRuntimeLibrary {
  fun ensureLoaded() {
    RuntimeLibrary.load()
  }
}
