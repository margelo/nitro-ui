package com.margelo.nitro.renderer

import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.callOnUI

class HybridWindowScene(override val initialURLs: Array<String> = emptyArray()) : HybridWindowSceneSpec() {
  val registeredWindows = mutableListOf<HybridWindowSpec>()
  override val windows
    get() = registeredWindows.toTypedArray()

  private val listeners = mutableMapOf<Int, Callback<(String) -> Unit>>()
  private var nextId = 0

  override fun addOnOpenURLListener(listener: Callback<(String) -> Unit>): ListenerSubscription {
    val id = nextId++
    listeners[id] = listener
    val remove: Callback<() -> Unit> = Callback.native {
      listeners.remove(id)
      Unit
    }
    return ListenerSubscription(remove)
  }

  internal fun receiveURL(url: String) {
    val current = listeners.values.toList()
    for (listener in current) listener.callOnUI(url)
  }

  override fun dispose() {
    listeners.clear()
    super.dispose()
  }

  companion object : HybridWindowSceneSpec.Companion
}
