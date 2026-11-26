package com.margelo.nitro.camera.utils

import android.util.Log
import androidx.annotation.UiThread
import androidx.fragment.app.FragmentActivity
import androidx.lifecycle.DefaultLifecycleObserver
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.LifecycleRegistry
import com.margelo.nitro.renderer.ActivityAttachment
import com.margelo.nitro.renderer.AndroidHost
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/**
 * A [LifecycleOwner] that binds to the [activity]'s lifecycle and has an additional
 * [isActive] property that pauses or resumes whatever the [activity]'s lifecycle is.
 */
class CustomLifecycle :
  ActivityAttachment,
  DefaultLifecycleObserver,
  LifecycleOwner {
  companion object {
    private const val TAG = "CustomLifecycle"
  }

  private val lifecycleRegistry = LifecycleRegistry(this)
  private val uiScope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

  @Volatile private var isActive: Boolean = false

  @Volatile private var isDestroyed = false

  private var activity: FragmentActivity? = null

  override val lifecycle: Lifecycle
    get() = lifecycleRegistry

  init {
    uiScope.launch {
      AndroidHost.register(this@CustomLifecycle)
      val attached =
        try {
          AndroidHost.activity
        } catch (_: IllegalStateException) {
          null
        }
      if (attached != null) onActivityAttached(attached) else updateLifecycle()
    }
  }

  suspend fun setActive(active: Boolean) {
    isActive = active
    withContext(Dispatchers.Main.immediate) {
      updateLifecycle()
    }
  }

  @UiThread
  fun destroy() {
    isDestroyed = true
    activity?.lifecycle?.removeObserver(this)
    moveTo(Lifecycle.State.DESTROYED)
  }

  @UiThread
  override fun onActivityAttached(activity: FragmentActivity) {
    if (isDestroyed) return
    this.activity?.lifecycle?.removeObserver(this)
    this.activity = activity
    activity.lifecycle.addObserver(this)
    updateLifecycle()
  }

  @UiThread
  override fun onActivityDetached() = Unit

  @UiThread
  override fun onResume(owner: LifecycleOwner) {
    updateLifecycle()
  }

  @UiThread
  override fun onPause(owner: LifecycleOwner) {
    updateLifecycle()
  }

  @UiThread
  override fun onDestroy(owner: LifecycleOwner) {
    if (activity?.isChangingConfigurations != true) {
      destroy()
    }
  }

  @UiThread
  private fun updateLifecycle() {
    if (isDestroyed) return
    val newState =
      when (activity?.lifecycle?.currentState) {
        Lifecycle.State.DESTROYED -> return
        null, Lifecycle.State.INITIALIZED -> Lifecycle.State.CREATED
        Lifecycle.State.CREATED, Lifecycle.State.STARTED -> if (isActive) Lifecycle.State.STARTED else Lifecycle.State.CREATED
        Lifecycle.State.RESUMED -> if (isActive) Lifecycle.State.RESUMED else Lifecycle.State.CREATED
      }
    moveTo(newState)
  }

  @UiThread
  private fun moveTo(state: Lifecycle.State) {
    val current = lifecycleRegistry.currentState
    if (current == state) return
    Log.i(TAG, "Switching lifecycle state from $current to $state...")

    // Move monotonically with events
    when {
      state > current -> {
        if (current < Lifecycle.State.CREATED) lifecycleRegistry.handleLifecycleEvent(Lifecycle.Event.ON_CREATE)
        if (state >= Lifecycle.State.STARTED &&
          current < Lifecycle.State.STARTED
        ) {
          lifecycleRegistry.handleLifecycleEvent(Lifecycle.Event.ON_START)
        }
        if (state >= Lifecycle.State.RESUMED &&
          current < Lifecycle.State.RESUMED
        ) {
          lifecycleRegistry.handleLifecycleEvent(Lifecycle.Event.ON_RESUME)
        }
      }
      else -> {
        if (current >= Lifecycle.State.RESUMED &&
          state < Lifecycle.State.RESUMED
        ) {
          lifecycleRegistry.handleLifecycleEvent(Lifecycle.Event.ON_PAUSE)
        }
        if (current >= Lifecycle.State.STARTED &&
          state < Lifecycle.State.STARTED
        ) {
          lifecycleRegistry.handleLifecycleEvent(Lifecycle.Event.ON_STOP)
        }
        if (current >= Lifecycle.State.CREATED &&
          state < Lifecycle.State.CREATED
        ) {
          lifecycleRegistry.handleLifecycleEvent(Lifecycle.Event.ON_DESTROY)
        }
      }
    }
  }
}
