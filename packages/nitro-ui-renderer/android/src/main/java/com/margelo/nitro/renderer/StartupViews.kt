package com.margelo.nitro.renderer

import android.content.Context
import android.util.Log
import java.util.concurrent.ConcurrentLinkedQueue
import kotlin.concurrent.thread

/**
 * Makes the Android views that the previous cold start needed for its first frame on a background thread, while the
 * Activity starts. Creating them on the main thread during the first render held up the first frame.
 *
 * Each [Kind] counts what startup asks of it until the first frame is drawn, and the next cold start makes that much
 * in advance. Views made off the main thread aren't attached to a window yet, as with `AsyncLayoutInflater`.
 */
object StartupViews {
  private const val TAG = "NitroUI"
  private const val PREFERENCES = "com.margelo.nitroui.startup"

  /** Something [StartupViews] makes in advance. Its [key] stores what startup needed of it. */
  abstract class Kind<T : Any>(internal val key: String) {
    private val ready = ConcurrentLinkedQueue<T>()

    /** What the current startup needs of this kind, in its own unit, such as views or items. Main thread only. */
    internal var need = 0

    /** Makes what [need] describes on a background thread, passing each view to [ready] as soon as it exists. */
    protected abstract fun make(context: Context, need: Int, ready: (T) -> Unit)

    /** Returns a view made in advance, or null when there is none left or none is ready yet. */
    fun take(): T? = ready.poll()

    internal fun prepare(context: Context, need: Int) {
      make(context, need) { view ->
        if (preparing) ready.add(view)
      }
    }

    internal fun clear() {
      ready.clear()
      need = 0
    }
  }

  private var kinds = emptyList<Kind<*>>()
  private var recording = false
  @Volatile private var preparing = false

  /** Adds [amount] to what the current startup needs of [kind]. */
  fun needs(kind: Kind<*>, amount: Int = 1) {
    if (recording) kind.need += amount
  }

  /** Records that the current startup needs at least [amount] of [kind]. */
  fun needsAtLeast(kind: Kind<*>, amount: Int) {
    if (recording && kind.need < amount) kind.need = amount
  }

  /**
   * Starts making what the previous cold start needed of [kinds], with the views' [context], and starts counting what
   * this one needs. Call it on the main thread, once the Activity has its content view.
   */
  fun start(context: Context, kinds: List<Kind<*>>) {
    check(recording == false) { "Startup views are already being made." }
    this.kinds = kinds
    recording = true
    preparing = true
    val application = context.applicationContext
    thread(name = "NitroUIStartupViews") {
      val preferences = application.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)
      for (kind in kinds) {
        if (preparing == false) break
        val need = preferences.getInt(kind.key, 0)
        if (need <= 0) continue
        try {
          kind.prepare(context, need)
        } catch (error: Throwable) {
          // A view that can't be made here is made on the main thread when it's needed, as before.
          Log.w(TAG, "Could not make ${kind.key} views in advance.", error)
        }
      }
    }
  }

  /** Stores what this startup needed for the next cold start and drops the views it didn't use. Main thread only. */
  fun finish(context: Context) {
    if (recording == false) return
    recording = false
    preparing = false
    val editor = context.applicationContext.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE).edit()
    for (kind in kinds) {
      editor.putInt(kind.key, kind.need)
      kind.clear()
    }
    editor.apply()
    kinds = emptyList()
  }

  /** Drops the views made in advance without storing anything, when the Activity goes away before its first frame. */
  fun cancel() {
    recording = false
    preparing = false
    for (kind in kinds) kind.clear()
    kinds = emptyList()
  }
}
