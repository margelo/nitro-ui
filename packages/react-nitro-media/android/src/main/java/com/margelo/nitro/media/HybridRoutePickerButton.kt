package com.margelo.nitro.media

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.view.MotionEvent
import android.view.View
import androidx.mediarouter.app.SystemOutputSwitcherDialogController
import com.margelo.nitro.renderer.AndroidHost
import com.margelo.nitro.renderer.GestureHost
import com.margelo.nitro.renderer.NativeView
import com.margelo.nitro.renderer.ViewOperations
import com.margelo.nitro.renderer.ViewState
import kotlin.math.min

/** Draws an output icon: a screen with a triangle under it. */
@SuppressLint("ViewConstructor")
internal class RoutePickerIconView(context: Context) : View(context), GestureHost {
  private val stroke = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
  private val fill = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
  private val screen = RectF()
  private val triangle = Path()

  var color = Color.BLACK
    set(value) {
      field = value
      invalidate()
    }

  init {
    isClickable = true
    contentDescription = "Choose an output device"
    setOnClickListener { SystemOutputSwitcherDialogController.showDialog(AndroidHost.activity) }
  }

  override var observeTouch: ((MotionEvent) -> Unit)? = null

  override fun dispatchTouchEvent(event: MotionEvent): Boolean {
    observeTouch?.invoke(event)
    return super.dispatchTouchEvent(event)
  }

  override fun onDraw(canvas: Canvas) {
    val size = min(width, height) * 0.6f
    val left = (width - size) / 2
    val top = (height - size) / 2
    stroke.color = color
    stroke.strokeWidth = size / 12
    fill.color = color
    screen.set(left, top, left + size, top + size * 0.7f)
    canvas.drawRoundRect(screen, size / 10, size / 10, stroke)
    triangle.reset()
    triangle.moveTo(left + size / 2, top + size * 0.55f)
    triangle.lineTo(left + size * 0.8f, top + size)
    triangle.lineTo(left + size * 0.2f, top + size)
    triangle.close()
    canvas.drawPath(triangle, fill)
  }
}

class HybridRoutePickerButton
private constructor(
  private val icon: RoutePickerIconView,
  override val nativeState: ViewState,
) : HybridRoutePickerButtonSpec(), NativeView, ViewOperations by nativeState {
  init {
    nativeState.bind(this)
  }

  override var tintColor: Double? = null
    set(value) {
      field = value
      icon.color = value?.let(::rgbaToArgb) ?: Color.BLACK
    }

  // Android's output switcher has no separate active state.
  override var activeTintColor: Double? = null

  companion object : HybridRoutePickerButtonSpec.Companion {
    override fun constructor(): HybridRoutePickerButton {
      val icon = RoutePickerIconView(AndroidHost.context)
      return HybridRoutePickerButton(icon, ViewState(icon))
    }

    private fun rgbaToArgb(rgba: Double): Int {
      val value = rgba.toLong().toInt()
      return (value ushr 8) or (value shl 24)
    }
  }
}
