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
  private val observer = LifecycleEventObserver { _, event ->
    when (event) {
      Lifecycle.Event.ON_RESUME -> emit(AppStateStatus.ACTIVE)
      Lifecycle.Event.ON_PAUSE -> emit(AppStateStatus.INACTIVE)
      Lifecycle.Event.ON_STOP -> emit(AppStateStatus.BACKGROUND)
      else -> Unit
    }
  }

  override val currentState: AppStateStatus
    get() = appState(lifecycle.currentState)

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
    // Adding the observer replays the events up to the current state, which emit deduplicates.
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
    // A listener may unsubscribe while it runs.
    for (listener in listeners.toTypedArray()) listener.callOnUI(state)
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
