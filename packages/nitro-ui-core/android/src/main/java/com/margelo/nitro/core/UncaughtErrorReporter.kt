package com.margelo.nitro.core

import androidx.annotation.Keep

@Keep
object UncaughtErrorReporter {
  @Volatile internal var observer: ((String, String) -> Unit)? = null

  // JNI calls this entry point for C++ errors. Keep the public JVM name stable.
  @JvmStatic
  @Keep
  fun onNativeError(source: String, message: String) {
    observer?.invoke(source, message)
  }

  internal fun report(source: ErrorSource, error: Throwable) {
    try {
      observer?.invoke(source.name, error.message ?: error.toString())
    } finally {
      GlobalErrorHandler.reportError(source, error)
    }
  }

  /** Asset requests can fail independently of application code, e.g. while offline. */
  internal fun reportAssetFailure(error: Throwable) {
    GlobalErrorHandler.reportError(ErrorSource.UI_CALLBACK, error)
  }
}
