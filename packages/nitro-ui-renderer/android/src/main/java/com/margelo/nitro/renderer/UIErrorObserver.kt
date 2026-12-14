package com.margelo.nitro.renderer

import com.margelo.nitro.core.ErrorSource
import com.margelo.nitro.core.GlobalErrorHandler

/** Forwards UI callback errors to both an optional runtime observer and Nitro's global handler. */
object UIErrorObserver {
  @Volatile private var observer: ((Throwable) -> Unit)? = null

  fun setObserver(observer: ((Throwable) -> Unit)?) {
    this.observer = observer
  }

  internal fun notifyObserver(error: Throwable) {
    observer?.invoke(error)
  }

  internal fun report(error: Throwable) {
    notifyObserver(error)
    GlobalErrorHandler.reportError(ErrorSource.UI_CALLBACK, error)
  }
}
