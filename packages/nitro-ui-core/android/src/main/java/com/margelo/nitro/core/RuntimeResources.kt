package com.margelo.nitro.core

import java.util.WeakHashMap

/** Main-Looper resources belonging to the current application runtime. */
internal object RuntimeResources {
  private enum class Phase {
    ACTIVE,
    DETACHED,
    CLOSING,
    CLOSED,
  }

  private val resources = WeakHashMap<AutoCloseable, Unit>()
  private val pending = mutableListOf<() -> Unit>()
  private var phase = Phase.CLOSED
  val isActive: Boolean
    get() = phase == Phase.ACTIVE
  var generation = 0L
    private set

  fun whenActive(action: () -> Unit) {
    when (phase) {
      Phase.ACTIVE -> action()
      Phase.DETACHED -> pending.add(action)
      Phase.CLOSING,
      Phase.CLOSED -> return
    }
  }

  fun setActive(active: Boolean) {
    phase = if (active) Phase.ACTIVE else Phase.DETACHED
    if (active) {
      val actions = pending.toList()
      pending.clear()
      for (action in actions) action()
    }
  }

  fun register(resource: AutoCloseable) {
    val canRegister = phase == Phase.ACTIVE || phase == Phase.DETACHED
    check(canRegister) { "Cannot create native resources while the runtime is closed." }
    resources[resource] = Unit
  }

  fun unregister(resource: AutoCloseable) {
    resources.remove(resource)
  }

  fun close() {
    generation++
    phase = Phase.CLOSING
    pending.clear()
    val current = buildList { for (resource in resources.keys) add(resource) }
    resources.clear()
    try {
      for (resource in current) resource.close()
    } finally {
      phase = Phase.CLOSED
    }
  }
}
