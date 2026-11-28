package com.margelo.nitro.navigation

import android.app.Dialog
import android.content.DialogInterface
import android.content.res.ColorStateList
import android.os.Bundle
import android.view.Gravity
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.LinearLayout
import android.widget.Toolbar
import androidx.activity.OnBackPressedCallback
import androidx.core.graphics.Insets
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.doOnNextLayout
import androidx.fragment.app.FragmentContainerView
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.bottomsheet.BottomSheetDialogFragment
import com.google.android.material.bottomsheet.BottomSheetDragHandleView
import com.google.android.material.color.MaterialColors
import com.google.android.material.shape.MaterialShapeDrawable
import com.margelo.nitro.core.callOnUI

class ModalSheet : BottomSheetDialogFragment() {
  lateinit var screen: HybridNavigationScreen
  lateinit var onUserDismiss: () -> Unit
  private lateinit var toolbar: Toolbar
  private lateinit var content: FragmentContainerView
  private val back =
    object : OnBackPressedCallback(false) {
      override fun handleOnBackPressed() {
        screen.onAndroidBackPress!!.callOnUI()
      }
    }

  override fun onCreateDialog(savedInstanceState: Bundle?): Dialog {
    val dialog = super.onCreateDialog(savedInstanceState) as BottomSheetDialog
    dialog.dismissWithAnimation = true
    // Back goes to the sheet's window while it's open, so the screen's own Back handler is listened for here.
    dialog.onBackPressedDispatcher.addCallback(this, back)
    return dialog
  }

  override fun onCreateView(
    inflater: LayoutInflater,
    container: ViewGroup?,
    savedInstanceState: Bundle?,
  ): View {
    val context = requireContext()
    val root = LinearLayout(context)
    root.orientation = LinearLayout.VERTICAL
    val handle = BottomSheetDragHandleView(context)
    val handleLayout = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
    handleLayout.gravity = Gravity.CENTER_HORIZONTAL
    root.addView(handle, handleLayout)
    toolbar = Toolbar(context)
    val density = resources.displayMetrics.density
    val toolbarHeight = (56 * density).toInt()
    val toolbarLayout = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, toolbarHeight)
    root.addView(toolbar, toolbarLayout)
    content = FragmentContainerView(context)
    content.id = View.generateViewId()
    val contentLayout = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
    root.addView(content, contentLayout)
    // Material moves the sheet below the status bar, so the screen inside doesn't need to.
    ViewCompat.setOnApplyWindowInsetsListener(root) { _, insets ->
      val types = WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
      val bars = insets.getInsets(types)
      val belowStatusBar = Insets.of(bars.left, 0, bars.right, bars.bottom)
      WindowInsetsCompat.Builder(insets).setInsets(types, belowStatusBar).build()
    }
    updateHeader()
    return root
  }

  override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
    super.onViewCreated(view, savedInstanceState)
    val transaction = childFragmentManager.beginTransaction()
    transaction.add(content.id, screen.fragment)
    transaction.commit()
  }

  override fun onStart() {
    super.onStart()
    // Material sheets are only as tall as their content, so this one is stretched to fill the screen.
    val dialog = requireDialog() as BottomSheetDialog
    val sheet = dialog.findViewById<View>(com.google.android.material.R.id.design_bottom_sheet)!!
    sheet.layoutParams.height = ViewGroup.LayoutParams.MATCH_PARENT
    // The sheet opens halfway, and the user drags it up to fill the screen.
    // Material adds the navigation bar's height on top, so it's taken off here to stop at exactly half.
    val window = requireActivity().window.decorView
    val navigationBar = ViewCompat.getRootWindowInsets(window)!!.getInsets(WindowInsetsCompat.Type.navigationBars())
    dialog.behavior.peekHeight = window.height / 2 - navigationBar.bottom
    dialog.behavior.setShouldRemoveExpandedCorners(false)
    // The screen inside paints the page color, so the sheet uses it too and looks like one surface.
    // The sheet also sits flat, because Material lightens a raised sheet's color in dark mode.
    val color = MaterialColors.getColor(requireActivity(), android.R.attr.colorBackground, "ModalSheet")
    sheet.doOnNextLayout {
      val background = it.background as MaterialShapeDrawable
      background.fillColor = ColorStateList.valueOf(color)
      background.elevation = 0f
      it.elevation = 0f
    }
  }

  // Android only calls this when the user drags the sheet down, taps outside it, or presses Back, not when our code closes it.
  override fun onCancel(dialog: DialogInterface) {
    super.onCancel(dialog)
    onUserDismiss()
  }

  fun updateHeader() {
    toolbar.title = screen.title ?: ""
    toolbar.visibility = if (screen.headerShown) View.VISIBLE else View.GONE
    back.isEnabled = screen.onAndroidBackPress != null
  }
}
