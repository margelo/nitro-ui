package com.margelo.nitro.core

import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.ProcessLifecycleOwner

class HybridApplicationLifecycle : HybridApplicationLifecycleSpec(), AutoCloseable {
  init {
    RuntimeResources.register(this)
  }

  // The process lifecycle combines every Activity and ignores the stop and restart of a configuration change.
  private val lifecycle = ProcessLifecycleOwner.get().lifecycle
  private val listeners = ArrayList<Callback<(ApplicationState) -> Unit>>()
  private var lastState = ApplicationState.BACKGROUND
  private var isObserving = false
  private var isEmitting = false
  private val observer = LifecycleEventObserver { _, _ ->
    // Registration replays earlier events. The owner already holds its current state.
    val next = state
    RuntimeResources.whenActive { emit(next) }
  }

  override val state: ApplicationState
    get() {
      // The process may have moved on while the runtime was detached.
      if (isEmitting) return lastState
      val current = lifecycle.currentState
      return applicationState(current)
    }

  override fun addOnStateChangedListener(
    listener: Callback<(state: ApplicationState) -> Unit>
  ): ListenerSubscription {
    listeners.add(listener)
    if (!isObserving) startObserving()
    val remove: Callback<() -> Unit> =
      Callback.native {
        if (listeners.remove(listener) && listeners.isEmpty()) stopObserving()
        Unit
      }
    return ListenerSubscription(remove)
  }

  // Observing only while listeners exist keeps apps that never subscribe free of lifecycle work.
  private fun startObserving() {
    isObserving = true
    lastState = state
    lifecycle.addObserver(observer)
  }

  private fun stopObserving() {
    if (!isObserving) return
    isObserving = false
    lifecycle.removeObserver(observer)
  }

  private fun emit(state: ApplicationState) {
    if (state == lastState) return
    lastState = state
    isEmitting = true
    try {
      // A listener may unsubscribe while it runs.
      for (listener in listeners.toTypedArray()) listener.callOnUI(state)
    } finally {
      isEmitting = false
    }
  }

  override fun close() = dispose()

  override fun dispose() {
    RuntimeResources.unregister(this)
    stopObserving()
    listeners.clear()
    super.dispose()
  }

  companion object : HybridApplicationLifecycleSpec.Companion {
    override fun constructor() = HybridApplicationLifecycle()
  }
}

private fun applicationState(state: Lifecycle.State) =
  when {
    state.isAtLeast(Lifecycle.State.RESUMED) -> ApplicationState.ACTIVE
    state.isAtLeast(Lifecycle.State.STARTED) -> ApplicationState.INACTIVE
    else -> ApplicationState.BACKGROUND
  }
