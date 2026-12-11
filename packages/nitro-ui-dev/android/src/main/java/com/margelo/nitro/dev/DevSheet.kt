package com.margelo.nitro.dev

import android.app.Activity
import android.content.res.ColorStateList
import android.view.ContextThemeWrapper
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.LinearLayout
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.doOnNextLayout
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.shape.CornerFamily
import com.google.android.material.shape.MaterialShapeDrawable

/** A sheet in its own window that opens at half height, and the user drags it up to fill the screen. */
internal class DevSheet(activity: Activity, style: DevStyle, content: View, private val onDismiss: () -> Unit) {
  // Material only gives the sheet a shaped background under a Material theme, and the app's theme may be AppCompat.
  private val dialog =
    BottomSheetDialog(ContextThemeWrapper(activity, com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar))
  private var isClosed = false

  init {
    val root = LinearLayout(activity)
    root.orientation = LinearLayout.VERTICAL
    val grabber = View(activity)
    grabber.background = style.rounded(style.tertiaryLabel, 2.5f)
    val grabberParams = LinearLayout.LayoutParams(style.px(36f), style.px(5f))
    grabberParams.gravity = Gravity.CENTER_HORIZONTAL
    grabberParams.topMargin = style.px(5f)
    root.addView(grabber, grabberParams)
    root.addView(content, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f))
    dialog.setContentView(root)
    // Android only calls this when the user drags the sheet down, taps outside it, or presses Back.
    dialog.setOnCancelListener { dismiss() }
    checkNotNull(dialog.window).setDimAmount(0.2f)

    // Material sheets are only as tall as their content, so this one is stretched to fill the screen.
    val sheet = dialog.findViewById<View>(com.google.android.material.R.id.design_bottom_sheet)!!
    sheet.layoutParams.height = ViewGroup.LayoutParams.MATCH_PARENT
    // Material adds the navigation bar's height on top, so it's taken off here to stop at exactly half.
    val window = activity.window.decorView
    val navigationBar = ViewCompat.getRootWindowInsets(window)!!.getInsets(WindowInsetsCompat.Type.navigationBars())
    dialog.behavior.peekHeight = window.height / 2 - navigationBar.bottom
    dialog.behavior.setShouldRemoveExpandedCorners(false)
    val radius = style.dp(ErrorSheetView.SHEET_CORNER_RADIUS)
    sheet.doOnNextLayout {
      val background = it.background as MaterialShapeDrawable
      background.fillColor = ColorStateList.valueOf(style.background)
      background.shapeAppearanceModel = background.shapeAppearanceModel.toBuilder()
        .setTopLeftCorner(CornerFamily.ROUNDED, radius)
        .setTopRightCorner(CornerFamily.ROUNDED, radius)
        .build()
    }
    dialog.show()
  }

  /** Closes the sheet. Only a close by the user calls `onDismiss`. */
  fun close() {
    if (isClosed) return
    isClosed = true
    dialog.dismiss()
  }

  private fun dismiss() {
    close()
    onDismiss()
  }
}
