package com.margelo.nitroui.runtime

import android.os.Handler
import android.os.Looper
import com.margelo.nitro.renderer.UIErrorObserver

/** Describes a local JavaScript or Hermes bytecode bundle selected for startup. */
data class OTABundleDescriptor(
  /** Filesystem path of an OTA bundle on disk, or `null` to evaluate the embedded APK asset. */
  val filePath: String?,
  /** Stable URL reported in stack traces and source maps (for example, `app:///main.hbc`). */
  val sourceURL: String,
  /** Whether this descriptor points to a downloaded OTA release rather than the embedded bundle. */
  val isOTA: Boolean,
)

/** Resolves the startup bundle and observes foreground launch health for OTA updates. */
interface OTABundleProvider {
  /** Selects the bundle to run for the current launch, or returns `null` to run the embedded bundle. */
  fun resolveBundle(embeddedAssetName: String): OTABundleDescriptor?

  /**
   * Called when evaluating or mounting an OTA bundle fails. Return a fallback descriptor, or `null`
   * to fall back to the embedded bundle in the same launch.
   */
  fun handleLaunchFailure(bundle: OTABundleDescriptor, error: Throwable): OTABundleDescriptor? = null

  /** Called once per runtime boot when the host Activity is in the foreground. */
  fun notifyForegroundLaunch(bundle: OTABundleDescriptor) {}

  /** Called when an uncaught JS, microtask, dispatcher, or UI callback error occurs. */
  fun reportUncaughtError(source: String, message: String) {}
}

/** Coordinates bundle selection, bounded same-launch fallback, and error forwarding on Android. */
internal object OTABootCoordinator {
  private val mainHandler = Handler(Looper.getMainLooper())

  @Volatile
  var provider: OTABundleProvider? = null
    set(value) {
      field = value
      val installed = value != null
      UIErrorObserver.setObserver(
        if (installed) { error -> reportUncaughtError("UICallback", error.message ?: error.toString()) }
        else null
      )
      if (RuntimeLibrary.isLoaded()) {
        JSRuntime.syncErrorObserver(installed)
      }
    }

  fun embeddedDescriptor(assetName: String, isDebug: Boolean): OTABundleDescriptor {
    val canonicalName = if (isDebug) assetName else "main.hbc"
    return OTABundleDescriptor(
      filePath = null,
      sourceURL = "app:///$canonicalName",
      isOTA = false,
    )
  }

  /**
   * Attempts to boot the provider's selected bundle, falling back at most once to a provider-chosen
   * OTA bundle and then to the embedded bundle if evaluation or window creation throws.
   */
  fun <T> bootWithFallback(
    embeddedAssetName: String,
    isDebug: Boolean,
    cleanupFailedAttempt: () -> Unit,
    attemptBoot: (OTABundleDescriptor) -> T,
  ): Pair<OTABundleDescriptor, T> {
    val currentProvider = provider
    val embedded = embeddedDescriptor(embeddedAssetName, isDebug)
    val selected = currentProvider?.resolveBundle(embeddedAssetName) ?: embedded

    try {
      return selected to attemptBoot(selected)
    } catch (error: Throwable) {
      if (!selected.isOTA) throw error
      cleanupFailedAttempt()
      val candidate = currentProvider?.handleLaunchFailure(selected, error)
      if (candidate != null && candidate.isOTA && candidate != selected) {
        try {
          return candidate to attemptBoot(candidate)
        } catch (fallbackError: Throwable) {
          cleanupFailedAttempt()
          currentProvider?.handleLaunchFailure(candidate, fallbackError)
        }
      }
      return embedded to attemptBoot(embedded)
    }
  }

  fun reportUncaughtError(source: String, message: String) {
    if (provider == null) return
    mainHandler.post {
      provider?.reportUncaughtError(source, message)
    }
  }
}
