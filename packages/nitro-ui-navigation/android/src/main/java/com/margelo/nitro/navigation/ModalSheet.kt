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
import androidx.core.view.doOnLayout
import androidx.core.view.doOnNextLayout
import androidx.fragment.app.FragmentContainerView
import com.google.android.material.bottomsheet.BottomSheetBehavior
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.bottomsheet.BottomSheetDialogFragment
import com.google.android.material.bottomsheet.BottomSheetDragHandleView
import com.google.android.material.color.MaterialColors
import com.google.android.material.shape.CornerFamily
import com.google.android.material.shape.MaterialShapeDrawable
import com.google.android.material.shape.ShapeAppearanceModel
import com.margelo.nitro.core.callOnUI

class ModalSheet : BottomSheetDialogFragment() {
  lateinit var screen: HybridNavigationScreen
  lateinit var onUserDismiss: () -> Unit
  private lateinit var handle: BottomSheetDragHandleView
  private lateinit var toolbar: Toolbar
  private lateinit var content: FragmentContainerView
  private var defaultShape: ShapeAppearanceModel? = null
  private var appliedState: BottomSheetState? = null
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
    dialog.behavior.addBottomSheetCallback(
      object : BottomSheetBehavior.BottomSheetCallback() {
        override fun onStateChanged(bottomSheet: View, newState: Int) {
          // Only the heights the sheet rests at are sent, not dragging, settling or hidden.
          val state = newState.restingState ?: return
          screen.notifyBottomSheetStateChanged(state)
        }

        override fun onSlide(bottomSheet: View, slideOffset: Float) {}
      },
    )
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
    handle = BottomSheetDragHandleView(context)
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
    updateSheet()
  }

  /** Applies the screen's bottom sheet settings, drag handle and corners. Unset settings go back to Material's defaults. */
  fun updateSheet() {
    val dialog = requireDialog() as BottomSheetDialog
    val behavior = dialog.behavior
    val options = screen.bottomSheetBehavior
    val density = resources.displayMetrics.density
    behavior.peekHeight = options?.peekHeight?.let { (it * density).toInt() } ?: BottomSheetBehavior.PEEK_HEIGHT_AUTO
    behavior.halfExpandedRatio = options?.halfExpandedRatio?.toFloat() ?: 0.5f
    behavior.expandedOffset = ((options?.expandedOffset ?: 0.0) * density).toInt()
    behavior.isFitToContents = options?.fitToContents ?: true
    behavior.skipCollapsed = options?.skipCollapsed ?: false
    behavior.isDraggableOnNestedScroll = screen.sheetExpandsWhenScrolledToEdge ?: true
    // Setting the state again would move a sheet the user dragged, so it's only set when it changes.
    val state = options?.state
    if (state != appliedState) {
      appliedState = state
      if (state != null) behavior.state = state.behaviorState
    }
    handle.visibility = if (screen.sheetGrabberVisible ?: true) View.VISIBLE else View.GONE
    val sheet = dialog.findViewById<View>(com.google.android.material.R.id.design_bottom_sheet)!!
    sheet.doOnLayout { updateCorners(it.background as MaterialShapeDrawable) }
  }

  private fun updateCorners(background: MaterialShapeDrawable) {
    // Material's own corners are kept, so clearing the option brings them back.
    val default = defaultShape ?: background.shapeAppearanceModel.also { defaultShape = it }
    val radius = screen.sheetCornerRadius
    if (radius == null) {
      background.shapeAppearanceModel = default
      return
    }
    val pixels = (radius * resources.displayMetrics.density).toFloat()
    background.shapeAppearanceModel = default.toBuilder()
      .setTopLeftCorner(CornerFamily.ROUNDED, pixels)
      .setTopRightCorner(CornerFamily.ROUNDED, pixels)
      .build()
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

private val BottomSheetState.behaviorState: Int
  get() = when (this) {
    BottomSheetState.COLLAPSED -> BottomSheetBehavior.STATE_COLLAPSED
    BottomSheetState.HALFEXPANDED -> BottomSheetBehavior.STATE_HALF_EXPANDED
    BottomSheetState.EXPANDED -> BottomSheetBehavior.STATE_EXPANDED
  }

private val Int.restingState: BottomSheetState?
  get() = when (this) {
    BottomSheetBehavior.STATE_COLLAPSED -> BottomSheetState.COLLAPSED
    BottomSheetBehavior.STATE_HALF_EXPANDED -> BottomSheetState.HALFEXPANDED
    BottomSheetBehavior.STATE_EXPANDED -> BottomSheetState.EXPANDED
    else -> null
  }
