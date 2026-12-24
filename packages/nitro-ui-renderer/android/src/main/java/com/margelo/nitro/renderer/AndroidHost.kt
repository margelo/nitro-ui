package com.margelo.nitro.renderer

import android.content.Context
import android.content.MutableContextWrapper
import android.content.res.Configuration
import android.view.ViewGroup
import androidx.core.util.Consumer
import androidx.fragment.app.FragmentActivity
import java.util.WeakHashMap

interface ActivityAttachment {
  fun onActivityAttached(activity: FragmentActivity)

  fun onActivityDetached()

  /** The Activity handled a configuration change itself, so it was not recreated. */
  fun onConfigurationChanged(configuration: Configuration) = Unit
}

object AndroidHost {
  private var currentActivity: FragmentActivity? = null
  private var currentRootContainer: ViewGroup? = null
  private var viewContext: MutableContextWrapper? = null
  private val attachments = WeakHashMap<ActivityAttachment, Unit>()
  private val configurationListener =
    Consumer<Configuration> { configuration ->
      val current = buildList { for (attachment in attachments.keys) add(attachment) }
      for (attachment in current) attachment.onConfigurationChanged(configuration)
    }
  val activity: FragmentActivity
    get() = checkNotNull(currentActivity) { "The NitroUI Activity is detached." }

  internal val rootContainer: ViewGroup
    get() = checkNotNull(currentRootContainer) { "The NitroUI Activity is detached." }

  internal var keyboardDismissal: KeyboardDismissal? = null
    private set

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

  internal fun unregister(attachment: ActivityAttachment) {
    attachments.remove(attachment)
  }

  fun attach(activity: FragmentActivity, reload: () -> Unit) {
    check(currentActivity == null || currentActivity === activity) {
      "NitroUI currently supports one Activity per process."
    }
    val content = activity.findViewById<ViewGroup>(android.R.id.content)
    if (currentActivity == null) {
      // Capture the fragment container before attaching window observers and presentations.
      val root = content.getChildAt(0)
      check(content.childCount == 1 && root is ViewGroup) {
        "The Activity must contain the NitroUI root container."
      }
      currentRootContainer = root
      activity.addOnConfigurationChangedListener(configurationListener)
    }
    currentActivity = activity
    if (keyboardDismissal == null) keyboardDismissal = KeyboardDismissal(activity)
    val wrapper = viewContext
    if (wrapper == null) viewContext = MutableContextWrapper(activity)
    else wrapper.baseContext = activity
    this.reload = reload
    val density = content.resources.displayMetrics.density.toDouble()
    viewportSize = Size(content.width / density, content.height / density)
    val current = buildList { for (attachment in attachments.keys) add(attachment) }
    for (attachment in current) attachment.onActivityAttached(activity)
  }

  fun detach(activity: FragmentActivity, preserve: Boolean) {
    if (currentActivity !== activity) return
    activity.removeOnConfigurationChangedListener(configurationListener)
    keyboardDismissal?.close()
    keyboardDismissal = null
    val current = buildList { for (attachment in attachments.keys) add(attachment) }
    for (attachment in current) attachment.onActivityDetached()
    viewContext?.baseContext = activity.applicationContext
    reload = null
    currentRootContainer = null
    currentActivity = null
    if (!preserve) {
      HybridApplication.clearRoot()
      attachments.clear()
      viewContext = null
    }
  }
}
