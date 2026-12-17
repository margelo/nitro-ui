package com.margelo.nitro.core

import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.ProcessLifecycleOwner

class HybridAppState : HybridAppStateSpec(), AutoCloseable {
  init {
    RuntimeResources.register(this)
  }

  // The process lifecycle combines every Activity and ignores the stop and restart of a configuration change.
  private val lifecycle = ProcessLifecycleOwner.get().lifecycle
  private val listeners = ArrayList<Callback<(AppStateStatus) -> Unit>>()
  private var lastState = AppStateStatus.BACKGROUND
  private var isObserving = false
  private var isEmitting = false
  private val observer = LifecycleEventObserver { _, _ ->
    // Registration replays earlier events. The owner already holds its current state.
    val state = currentState
    RuntimeResources.whenActive { emit(state) }
  }

  override val currentState: AppStateStatus
    get() {
      // The process may have moved on while the runtime was detached.
      if (isEmitting) return lastState
      return appState(lifecycle.currentState)
    }

  override fun addOnStateChangedListener(
    listener: Callback<(state: AppStateStatus) -> Unit>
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
    lastState = currentState
    lifecycle.addObserver(observer)
  }

  private fun stopObserving() {
    if (!isObserving) return
    isObserving = false
    lifecycle.removeObserver(observer)
  }

  private fun emit(state: AppStateStatus) {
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

  companion object : HybridAppStateSpec.Companion {
    override fun constructor() = HybridAppState()
  }
}

private fun appState(state: Lifecycle.State) =
  when {
    state.isAtLeast(Lifecycle.State.RESUMED) -> AppStateStatus.ACTIVE
    state.isAtLeast(Lifecycle.State.STARTED) -> AppStateStatus.INACTIVE
    else -> AppStateStatus.BACKGROUND
  }
