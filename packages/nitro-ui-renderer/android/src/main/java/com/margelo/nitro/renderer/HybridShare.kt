package com.margelo.nitro.renderer

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.view.View
import android.view.ViewTreeObserver
import androidx.core.content.ContextCompat
import androidx.core.content.IntentCompat
import androidx.fragment.app.FragmentActivity
import com.margelo.nitro.core.Promise
import com.margelo.nitro.core.RuntimeResources

class HybridShare : HybridShareSpec() {
  companion object : HybridShareSpec.Companion {
    override fun share(content: ShareContent): Promise<ShareResult> = SharePresenter.share(content)
  }
}

/**
 * Shows Android's share sheet and resolves once it closes.
 * The chooser reports the app the person picked through a broadcast. It closes when the Activity's window has focus again,
 * which also works for an Activity recreated while the chooser was open.
 */
private object SharePresenter : ActivityAttachment, AutoCloseable {
  private var pending: Promise<ShareResult>? = null
  private var chosenPackage: String? = null
  private var chosenCallback: PendingIntent? = null
  private var watchedView: View? = null
  private val mainHandler = Handler(Looper.getMainLooper())

  private val receiver =
    object : BroadcastReceiver() {
      override fun onReceive(context: Context, intent: Intent) {
        val component = IntentCompat.getParcelableExtra(intent, Intent.EXTRA_CHOSEN_COMPONENT, ComponentName::class.java)
        chosenPackage = component?.packageName
      }
    }

  private val focusListener =
    ViewTreeObserver.OnWindowFocusChangeListener { hasFocus ->
      if (hasFocus) finishSoon()
    }

  fun share(content: ShareContent): Promise<ShareResult> {
    check(pending == null) { "A share sheet is already showing." }
    val activity = AndroidHost.activity
    val send = Intent(Intent.ACTION_SEND)
    send.type = "text/plain"
    send.putExtra(Intent.EXTRA_TEXT, listOfNotNull(content.message, content.url).joinToString("\n"))
    if (content.subject != null) {
      send.putExtra(Intent.EXTRA_SUBJECT, content.subject)
      // The share sheet shows this above the shared text.
      send.putExtra(Intent.EXTRA_TITLE, content.subject)
    }

    val chosen = chosenCallback(activity.applicationContext)
    val promise = Promise<ShareResult>()
    pending = promise
    chosenPackage = null
    RuntimeResources.register(this)
    AndroidHost.register(this)
    try {
      activity.startActivity(Intent.createChooser(send, null, chosen.intentSender))
    } catch (error: RuntimeException) {
      close()
      throw error
    }
    // The window still has focus here. It loses focus to the chooser and gets it back when the chooser closes.
    watch(activity)
    return promise
  }

  override fun onActivityAttached(activity: FragmentActivity) {
    if (pending == null) return
    watch(activity)
    // A recreated Activity has focus only once nothing covers it.
    if (activity.window.decorView.hasWindowFocus()) finishSoon()
  }

  override fun onActivityDetached() = unwatch()

  // The runtime closed or reloaded, so nothing waits for the result.
  override fun close() {
    pending = null
    chosenPackage = null
    unwatch()
    RuntimeResources.unregister(this)
  }

  /**
   * Returns the PendingIntent that the chooser fills in with the app the person picked.
   * Creating it and registering its receiver are calls to the system that take a few milliseconds on the main thread,
   * so the first share does both, and later shares reuse them for the life of the process.
   */
  private fun chosenCallback(context: Context): PendingIntent {
    chosenCallback?.let { return it }
    val action = "${context.packageName}.NITRO_UI_SHARE_TARGET_CHOSEN"
    // The chooser fills in the chosen app, so the PendingIntent must be mutable. Naming the package makes it explicit.
    val callback = Intent(action).setPackage(context.packageName)
    val mutable = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) PendingIntent.FLAG_MUTABLE else 0
    val chosen = PendingIntent.getBroadcast(context, 0, callback, PendingIntent.FLAG_UPDATE_CURRENT or mutable)
    // Our own PendingIntent sends the broadcast, so the receiver doesn't need to be exported.
    ContextCompat.registerReceiver(context, receiver, IntentFilter(action), ContextCompat.RECEIVER_NOT_EXPORTED)
    chosenCallback = chosen
    return chosen
  }

  private fun finishSoon() {
    val promise = pending ?: return
    // Let a broadcast that was sent as the chooser closed arrive first.
    mainHandler.post {
      // Another share may have started since.
      if (pending !== promise) return@post
      val chosen = chosenPackage
      close()
      promise.resolve(ShareResult(completed = chosen != null, activityType = chosen))
    }
  }

  private fun watch(activity: FragmentActivity) {
    unwatch()
    val view = activity.window.decorView
    view.viewTreeObserver.addOnWindowFocusChangeListener(focusListener)
    watchedView = view
  }

  private fun unwatch() {
    watchedView?.viewTreeObserver?.removeOnWindowFocusChangeListener(focusListener)
    watchedView = null
  }
}
