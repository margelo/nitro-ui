package com.margelo.nitro.media

import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.ErrorSource
import com.margelo.nitro.core.GlobalErrorHandler
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.core.callSync

/** Listeners registered from JavaScript. Used only on the main Looper. */
internal class ListenerSet<T> {
  private val listeners = LinkedHashMap<Long, (T) -> Unit>()
  private var nextId = 0L

  /** Runs when the first listener is added or the last one is removed. */
  var onActiveChange: ((Boolean) -> Unit)? = null

  val isEmpty: Boolean
    get() = listeners.isEmpty()

  fun add(listener: (T) -> Unit): ListenerSubscription {
    val id = nextId++
    val wasEmpty = listeners.isEmpty()
    listeners[id] = listener
    if (wasEmpty) onActiveChange?.invoke(true)
    val remove: Callback<() -> Unit> =
      Callback.native {
        remove(id)
        Unit
      }
    return ListenerSubscription(remove)
  }

  fun emit(value: T) {
    val current = listeners.values.toList()
    for (listener in current) listener(value)
  }

  fun removeAll() {
    if (listeners.isEmpty()) return
    listeners.clear()
    onActiveChange?.invoke(false)
  }

  private fun remove(id: Long) {
    if (listeners.remove(id) == null) return
    if (listeners.isEmpty()) onActiveChange?.invoke(false)
  }
}

internal fun ListenerSet<Unit>.emit() = emit(Unit)

/** Calls a JavaScript callback from a native event that already runs on the JS Looper. */
internal fun dispatchToJs(call: () -> Unit) {
  RuntimeResources.whenActive {
    try {
      call()
    } catch (error: Throwable) {
      GlobalErrorHandler.reportError(ErrorSource.NATIVE_CALLBACK, error)
    }
  }
}

@JvmName("addCallback")
internal fun <T> ListenerSet<T>.add(listener: Callback<(T) -> Unit>): ListenerSubscription =
  add { value -> dispatchToJs { listener.callSync(value) } }

@JvmName("addVoidCallback")
internal fun ListenerSet<Unit>.add(listener: Callback<() -> Unit>): ListenerSubscription =
  add { _ -> dispatchToJs { listener.callSync() } }
