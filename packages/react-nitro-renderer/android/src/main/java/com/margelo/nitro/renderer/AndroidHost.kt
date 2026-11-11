package com.margelo.nitro.renderer

import android.content.Context
import android.content.MutableContextWrapper
import androidx.fragment.app.FragmentActivity
import java.util.WeakHashMap

interface ActivityAttachment {
  fun onActivityAttached(activity: FragmentActivity)

  fun onActivityDetached()
}

object AndroidHost {
  private var currentActivity: FragmentActivity? = null
  private var viewContext: MutableContextWrapper? = null
  private val attachments = WeakHashMap<ActivityAttachment, Unit>()
  val activity: FragmentActivity
    get() = checkNotNull(currentActivity) { "The React Nitro Activity is detached." }

  val context: Context
    get() = checkNotNull(viewContext) { "Attach the Android host before creating views." }

  var viewportSize = Size(0.0, 0.0)
    private set

  var reload: (() -> Unit)? = null

  fun clearSession() {
    HybridApplication.clearRoot()
    attachments.clear()
  }

  fun register(attachment: ActivityAttachment) {
    attachments[attachment] = Unit
  }

  fun unregister(attachment: ActivityAttachment) {
    attachments.remove(attachment)
  }

  fun attach(activity: FragmentActivity, reload: () -> Unit) {
    check(currentActivity == null || currentActivity === activity) {
      "React Nitro currently supports one Activity per process."
    }
    currentActivity = activity
    val wrapper = viewContext
    if (wrapper == null) viewContext = MutableContextWrapper(activity)
    else wrapper.baseContext = activity
    this.reload = reload
    val content = activity.findViewById<android.view.View>(android.R.id.content)
    val density = content.resources.displayMetrics.density.toDouble()
    viewportSize = Size(content.width / density, content.height / density)
    val current = attachments.keys.toList()
    for (attachment in current) attachment.onActivityAttached(activity)
  }

  fun detach(activity: FragmentActivity, preserve: Boolean) {
    if (currentActivity !== activity) return
    val current = attachments.keys.toList()
    for (attachment in current) attachment.onActivityDetached()
    viewContext?.baseContext = activity.applicationContext
    reload = null
    currentActivity = null
    if (!preserve) {
      HybridApplication.clearRoot()
      attachments.clear()
      viewContext = null
    }
  }
}
