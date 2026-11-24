package com.margelo.nitro.dev

import android.animation.Animator
import android.animation.AnimatorListenerAdapter
import android.animation.ValueAnimator
import android.annotation.SuppressLint
import android.app.Activity
import android.app.Dialog
import android.graphics.Color
import android.graphics.Outline
import android.view.Gravity
import android.view.MotionEvent
import android.view.VelocityTracker
import android.view.View
import android.view.ViewOutlineProvider
import android.view.WindowManager
import android.view.animation.DecelerateInterpolator
import android.widget.FrameLayout
import android.widget.LinearLayout
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.doOnLayout
import kotlin.math.abs

/** A sheet in its own window with a half-height and a full-height position. */
internal class DevSheet(activity: Activity, style: DevStyle, content: View, handle: View, private val onDismiss: () -> Unit) {
  private val dialog = Dialog(activity, android.R.style.Theme_Translucent_NoTitleBar)
  private val root = FrameLayout(activity)
  private val sheet = LinearLayout(activity)
  private val fling = 1000 * style.dp(1f)
  private var animator: ValueAnimator? = null
  private var topInset = 0
  private var isLarge = false
  private var isClosed = false

  init {
    sheet.orientation = LinearLayout.VERTICAL
    sheet.background = style.rounded(style.background, ErrorSheetView.SHEET_CORNER_RADIUS)
    sheet.clipToOutline = true
    sheet.outlineProvider = object : ViewOutlineProvider() {
      override fun getOutline(view: View, outline: Outline) {
        // Round only the top corners.
        val radius = style.dp(ErrorSheetView.SHEET_CORNER_RADIUS)
        outline.setRoundRect(0, 0, view.width, view.height + radius.toInt(), radius)
      }
    }
    sheet.isClickable = true
    val grabber = View(activity)
    grabber.background = style.rounded(style.tertiaryLabel, 2.5f)
    val grabberParams = LinearLayout.LayoutParams(style.px(36f), style.px(5f))
    grabberParams.gravity = Gravity.CENTER_HORIZONTAL
    grabberParams.topMargin = style.px(5f)
    sheet.addView(grabber, grabberParams)
    sheet.addView(content, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f))
    val drag = Drag()
    grabber.setOnTouchListener(drag)
    handle.setOnTouchListener(drag)
    root.addView(sheet, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, 0, Gravity.BOTTOM))
    root.setOnClickListener { dismiss() }
    ViewCompat.setOnApplyWindowInsetsListener(root) { _, insets ->
      val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
      topInset = bars.top
      sheet.setPadding(0, 0, 0, bars.bottom)
      insets
    }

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
    dialog.show()
    root.doOnLayout {
      setHeight(mediumHeight(), animated = false)
      sheet.translationY = sheet.layoutParams.height.toFloat()
      sheet.animate().translationY(0f).setDuration(300).setInterpolator(DecelerateInterpolator(2f)).start()
    }
  }

  /** Closes without animating. */
  fun close() {
    if (isClosed) return
    isClosed = true
    animator?.cancel()
    dialog.dismiss()
  }

  private fun dismiss() {
    close()
    onDismiss()
  }

  private fun mediumHeight(): Int = root.height / 2

  private fun largeHeight(): Int = root.height - topInset

  private fun setHeight(height: Int, animated: Boolean) {
    animator?.cancel()
    val params = sheet.layoutParams
    if (animated == false) {
      params.height = height
      sheet.layoutParams = params
      return
    }
    val animator = ValueAnimator.ofInt(params.height, height)
    animator.duration = 250
    animator.interpolator = DecelerateInterpolator()
    animator.addUpdateListener {
      params.height = it.animatedValue as Int
      sheet.layoutParams = params
    }
    this.animator = animator
    animator.start()
  }

  /** Drags the sheet between its two heights, or down to close it. */
  private inner class Drag : View.OnTouchListener {
    private var tracker: VelocityTracker? = null
    private var startY = 0f
    private var startHeight = 0

    @SuppressLint("ClickableViewAccessibility")
    override fun onTouch(handle: View, event: MotionEvent): Boolean {
      val params = sheet.layoutParams
      when (event.actionMasked) {
        MotionEvent.ACTION_DOWN -> {
          animator?.cancel()
          startY = event.rawY
          startHeight = params.height
          tracker = VelocityTracker.obtain()
          tracker?.addMovement(event)
        }
        MotionEvent.ACTION_MOVE -> {
          tracker?.addMovement(event)
          params.height = (startHeight - (event.rawY - startY)).toInt().coerceIn(0, largeHeight())
          sheet.layoutParams = params
        }
        MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
          val tracker = checkNotNull(tracker)
          tracker.addMovement(event)
          tracker.computeCurrentVelocity(1000)
          val velocity = tracker.yVelocity
          tracker.recycle()
          this.tracker = null
          finish(params.height, velocity)
        }
      }
      return true
    }

    private fun finish(height: Int, velocity: Float) {
      val medium = mediumHeight()
      if (height < medium / 2 || (velocity > fling && height < medium)) {
        sheet.animate().translationY(height.toFloat()).setDuration(200).setListener(object : AnimatorListenerAdapter() {
          override fun onAnimationEnd(animation: Animator) = dismiss()
        }).start()
        return
      }
      isLarge = when {
        abs(velocity) > fling -> velocity < 0
        else -> abs(height - largeHeight()) < abs(height - medium)
      }
      setHeight(if (isLarge) largeHeight() else medium, animated = true)
    }
  }
}
