package com.margelo.nitro.media

import android.app.Activity
import android.app.Application
import android.os.Bundle
import androidx.lifecycle.Lifecycle
import com.margelo.nitro.renderer.AndroidHost

/** Reports when the app moves between the foreground and the background. Used only on the main Looper. */
internal object AppVisibility : Application.ActivityLifecycleCallbacks {
  private val listeners = LinkedHashSet<(isInBackground: Boolean) -> Unit>()
  private var startedActivities = 0
  private var isRegistered = false

  val isInBackground: Boolean
    get() = startedActivities == 0

  fun addListener(listener: (isInBackground: Boolean) -> Unit) {
    register()
    listeners.add(listener)
  }

  fun removeListener(listener: (isInBackground: Boolean) -> Unit) {
    listeners.remove(listener)
  }

  private fun register() {
    if (isRegistered) return
    isRegistered = true
    val application = AndroidHost.context.applicationContext as Application
    application.registerActivityLifecycleCallbacks(this)
    // The activity may have started before the first player registered.
    val activity = runCatching { AndroidHost.activity }.getOrNull()
    if (activity != null && activity.lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)) startedActivities = 1
  }

  override fun onActivityStarted(activity: Activity) {
    startedActivities++
    if (startedActivities == 1) notifyListeners(false)
  }

  override fun onActivityStopped(activity: Activity) {
    if (startedActivities == 0) return
    startedActivities--
    if (startedActivities == 0) notifyListeners(true)
  }

  private fun notifyListeners(isInBackground: Boolean) {
    for (listener in listeners.toList()) listener(isInBackground)
  }

  override fun onActivityCreated(activity: Activity, savedInstanceState: Bundle?) = Unit

  override fun onActivityResumed(activity: Activity) = Unit

  override fun onActivityPaused(activity: Activity) = Unit

  override fun onActivitySaveInstanceState(activity: Activity, outState: Bundle) = Unit

  override fun onActivityDestroyed(activity: Activity) = Unit
}
