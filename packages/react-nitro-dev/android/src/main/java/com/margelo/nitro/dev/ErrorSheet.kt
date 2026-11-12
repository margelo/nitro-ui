package com.margelo.nitro.dev

import android.animation.Animator
import android.animation.AnimatorListenerAdapter
import android.animation.ValueAnimator
import android.annotation.SuppressLint
import android.app.Dialog
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.graphics.Color
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.MotionEvent
import android.view.VelocityTracker
import android.view.View
import android.view.WindowManager
import android.view.animation.DecelerateInterpolator
import android.widget.FrameLayout
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.doOnLayout
import androidx.fragment.app.FragmentActivity
import com.margelo.nitro.renderer.ActivityAttachment
import com.margelo.nitro.renderer.AndroidHost
import java.net.HttpURLConnection
import java.net.URL
import java.util.UUID
import java.util.concurrent.Executors
import java.util.concurrent.Future
import kotlin.math.abs

/** Collects development errors and shows them in a sheet. */
internal object ErrorSheet : ErrorSheetView.Actions, ActivityAttachment {
  val requests = Executors.newSingleThreadExecutor()
  val main = Handler(Looper.getMainLooper())
  var serverURL: String? = null
  var onReload: (() -> Unit)? = null

  private val reports = mutableListOf<ErrorReport>()
  /** Shown on its own at full height until an update builds again. */
  private var buildError: ErrorReport? = null
  private var selectedIndex = 0
  private var sheetRequested = false
  private val pending = mutableMapOf<UUID, Future<*>>()
  private var dialog: Dialog? = null
  private var root: FrameLayout? = null
  private var view: ErrorSheetView? = null
  private var isLarge = false
  private var heightAnimator: ValueAnimator? = null
  private var topInset = 0
  private var bottomInset = 0

  private val isEmpty: Boolean get() = reports.isEmpty() && buildError == null
  private val shownReport: ErrorReport get() = buildError ?: reports[selectedIndex]
  private val shownReportID: UUID? get() = if (isEmpty) null else shownReport.id

  fun show(message: String, title: String) {
    val existing = reports.indexOfFirst { it.message == message && it.title == title }
    if (existing >= 0) {
      reports[existing].occurrences += 1
      selectedIndex = existing
    } else {
      reports.add(ErrorReport(message, title))
      selectedIndex = reports.size - 1
    }
    update()
    updateNotification()
    symbolicate(reports[selectedIndex].id, message)
  }

  /** Opens the sheet right away, since the launcher hides the badge. */
  fun showLoadError(message: String, title: String) {
    show(message, title)
    open()
  }

  fun showBuildError(message: String, title: String) {
    val existing = buildError
    val report = if (existing != null && existing.message == message && existing.title == title) {
      existing.occurrences += 1
      existing
    } else {
      ErrorReport(message, title)
    }
    buildError = report
    update()
    updateNotification()
    updateSheetMode()
    // Give source mapping a brief chance to finish before opening the sheet.
    if (dialog == null) {
      symbolicate(report.id, message) { if (shownReportID == report.id) present() }
      main.postDelayed(::present, 300)
    } else {
      symbolicate(report.id, message)
    }
  }

  fun hideBuildError() {
    if (buildError == null) return
    buildError = null
    update()
    if (sheetRequested && isEmpty == false) {
      updateSheetMode()
      present()
    } else {
      dismiss()
    }
  }

  fun hide() {
    pending.values.forEach { it.cancel(true) }
    pending.clear()
    reports.clear()
    buildError = null
    selectedIndex = 0
    view?.clear()
    dismiss()
  }

  private fun open() {
    if (isEmpty) return
    sheetRequested = true
    present()
  }

  fun updateNotification() {
    val warnings = reports.count { it.isWarning }
    val errors = reports.size - warnings
    if (Launcher.isVisible || DevMenu.isVisible || sheetRequested || dialog != null || buildError != null || errors + warnings == 0) {
      ErrorNotification.hide()
      return
    }
    ErrorNotification.show(activity(), errors, warnings, ::open)
  }

  /** The pill and the sheet close with the Activity and open again in the recreated one. */
  private fun activity(): FragmentActivity {
    AndroidHost.register(this)
    return AndroidHost.activity
  }

  private fun symbolicate(id: UUID, message: String, done: () -> Unit = {}) {
    val serverURL = serverURL ?: return done()
    if (pending.containsKey(id)) return
    pending[id] = requests.submit {
      // The original error stays visible when the dev server is unavailable.
      val result = runCatching { requestSymbolication(serverURL, message) }.getOrNull()
      main.post {
        pending.remove(id)
        if (result != null) apply(id, result)
        done()
      }
    }
  }

  private fun requestSymbolication(serverURL: String, message: String): ErrorSymbolication? {
    val connection = URL("$serverURL/symbolicate").openConnection() as HttpURLConnection
    try {
      connection.requestMethod = "POST"
      connection.doOutput = true
      connection.setRequestProperty("Content-Type", "text/plain; charset=utf-8")
      connection.outputStream.use { it.write(message.toByteArray()) }
      if (connection.responseCode != HttpURLConnection.HTTP_OK) return null
      return ErrorSymbolication.parse(connection.inputStream.bufferedReader().readText())
    } finally {
      connection.disconnect()
    }
  }

  private fun apply(id: UUID, result: ErrorSymbolication) {
    val build = buildError
    if (build?.id == id) {
      build.apply(result)
      return update()
    }
    val index = reports.indexOfFirst { it.id == id }
    if (index < 0) return
    reports[index].apply(result)
    if (selectedIndex == index) update()
  }

  private fun update() {
    val view = view ?: return
    if (isEmpty) return
    view.update(shownReport, buildError != null, selectedIndex, reports.size)
    if (isLarge == false) root?.doOnLayout { resize(animated = true) }
  }

  fun present() {
    updateNotification()
    if ((sheetRequested || buildError != null) == false || dialog != null || ReloadAnimation.isReloading) return
    val activity = activity()
    val style = DevStyle(activity)
    val view = ErrorSheetView(activity, style, this)
    val root = FrameLayout(activity)
    root.addView(view, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, 0, Gravity.BOTTOM))
    root.setOnClickListener { if (buildError == null) dismiss() }
    view.isClickable = true
    val drag = SheetDrag(activity)
    view.grabber.setOnTouchListener(drag)
    view.navigationBar.setOnTouchListener(drag)
    ViewCompat.setOnApplyWindowInsetsListener(root) { _, insets ->
      val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
      topInset = bars.top
      bottomInset = bars.bottom
      view.setPadding(0, 0, 0, bars.bottom)
      insets
    }

    val dialog = Dialog(activity, android.R.style.Theme_Translucent_NoTitleBar)
    dialog.setContentView(root)
    val window = checkNotNull(dialog.window)
    window.setLayout(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT)
    WindowCompat.setDecorFitsSystemWindows(window, false)
    // The legacy translucent theme leaves the system bars opaque without this.
    window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS)
    window.statusBarColor = Color.TRANSPARENT
    window.navigationBarColor = Color.TRANSPARENT
    window.addFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND)
    window.setDimAmount(0.2f)
    dialog.setOnCancelListener { dismiss() }
    this.dialog = dialog
    this.root = root
    this.view = view
    isLarge = buildError != null
    updateSheetMode()
    update()
    dialog.show()
    updateNotification()
    root.doOnLayout {
      resize(animated = false)
      view.translationY = view.layoutParams.height.toFloat()
      view.animate().translationY(0f).setDuration(300).setInterpolator(DecelerateInterpolator(2f)).start()
    }
  }

  private fun updateSheetMode() {
    val dialog = dialog ?: return
    val building = buildError != null
    dialog.setCancelable(building == false)
    isLarge = building
    view?.setExpanded(building)
    root?.doOnLayout { resize(animated = true) }
  }

  private fun largeHeight(): Int = checkNotNull(root).height - topInset

  private fun compactHeight(): Int {
    val root = checkNotNull(root)
    return minOf(checkNotNull(view).compactHeight(root.width, bottomInset), largeHeight())
  }

  private fun resize(animated: Boolean) {
    setHeight(if (isLarge) largeHeight() else compactHeight(), animated)
  }

  private fun setHeight(height: Int, animated: Boolean) {
    val view = view ?: return
    heightAnimator?.cancel()
    val params = view.layoutParams
    if (animated == false || params.height == 0) {
      params.height = height
      view.layoutParams = params
      return
    }
    val animator = ValueAnimator.ofInt(params.height, height)
    animator.duration = 250
    animator.interpolator = DecelerateInterpolator()
    animator.addUpdateListener {
      params.height = it.animatedValue as Int
      view.layoutParams = params
    }
    heightAnimator = animator
    animator.start()
  }

  private fun setLarge(large: Boolean) {
    isLarge = large
    view?.setExpanded(large || buildError != null)
    resize(animated = true)
  }

  private fun dismiss() {
    sheetRequested = false
    heightAnimator?.cancel()
    heightAnimator = null
    dialog?.dismiss()
    dialog = null
    root = null
    view = null
    updateNotification()
  }

  override fun onActivityAttached(activity: FragmentActivity) {
    present()
  }

  override fun onActivityDetached() {
    heightAnimator?.cancel()
    dialog?.dismiss()
    dialog = null
    root = null
    view = null
    ErrorNotification.hide()
  }

  override fun toggleSize() = setLarge(isLarge == false)

  override fun showPrevious() {
    selectedIndex -= 1
    update()
  }

  override fun showNext() {
    selectedIndex += 1
    update()
  }

  override fun reload() {
    onReload?.invoke()
  }

  override fun hideErrors() = dismiss()

  override fun deleteError() {
    reports.removeAt(selectedIndex)
    if (reports.isEmpty()) {
      dismiss()
    } else {
      selectedIndex = minOf(selectedIndex, reports.size - 1)
      update()
    }
  }

  override fun copyError() {
    val context = AndroidHost.activity
    val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
    clipboard.setPrimaryClip(ClipData.newPlainText(shownReport.title, shownReport.displayMessage))
  }

  /** Drags the sheet between its two heights, or down to close it. */
  private class SheetDrag(context: Context) : View.OnTouchListener {
    private val fling = 1000 * context.resources.displayMetrics.density
    private var tracker: VelocityTracker? = null
    private var startY = 0f
    private var startHeight = 0

    @SuppressLint("ClickableViewAccessibility")
    override fun onTouch(handle: View, event: MotionEvent): Boolean {
      val view = view ?: return false
      val params = view.layoutParams
      when (event.actionMasked) {
        MotionEvent.ACTION_DOWN -> {
          heightAnimator?.cancel()
          startY = event.rawY
          startHeight = params.height
          tracker = VelocityTracker.obtain()
          tracker?.addMovement(event)
        }
        MotionEvent.ACTION_MOVE -> {
          tracker?.addMovement(event)
          params.height = (startHeight - (event.rawY - startY)).toInt().coerceIn(0, largeHeight())
          view.layoutParams = params
        }
        MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
          val tracker = checkNotNull(tracker)
          tracker.addMovement(event)
          tracker.computeCurrentVelocity(1000)
          val velocity = tracker.yVelocity
          tracker.recycle()
          this.tracker = null
          finish(view, params.height, velocity)
        }
      }
      return true
    }

    private fun finish(view: View, height: Int, velocity: Float) {
      if (buildError != null) return setLarge(true)
      val compact = compactHeight()
      val closing = height < compact / 2 || (velocity > fling && height < compact)
      if (closing) {
        view.animate().translationY(height.toFloat()).setDuration(200).setListener(object : AnimatorListenerAdapter() {
          override fun onAnimationEnd(animation: Animator) = dismiss()
        }).start()
        return
      }
      val large = when {
        abs(velocity) > fling -> velocity < 0
        else -> abs(height - largeHeight()) < abs(height - compact)
      }
      setLarge(large)
    }
  }
}
