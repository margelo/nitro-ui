package com.margelo.nitro.navigation

import android.content.Context
import android.text.SpannableString
import android.text.Spanned
import android.text.style.ForegroundColorSpan
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.widget.LinearLayout
import android.widget.Toolbar
import androidx.core.graphics.Insets
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.google.android.material.color.MaterialColors

// Keep the fragment transition on its own view so app updates can still style the content.
internal class NavigationStackScreenView(context: Context, val content: View) : LinearLayout(context) {
  private val toolbar = Toolbar(context)
  private val headerBackground =
    MaterialColors.getColor(context, android.R.attr.colorBackground, "NavigationStackScreen")
  private val toolbarHeight = (56 * resources.displayMetrics.density).toInt()
  private val actions = HeaderActions(toolbar)
  private var navigationIconTint: Int? = null
  private var systemInsets = Insets.NONE
  private var transparent = false

  init {
    orientation = VERTICAL
    toolbar.visibility = GONE
    // A transparent header draws over the content.
    toolbar.translationZ = 1f
    addView(toolbar, LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, toolbarHeight))
    addView(content, LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
    ViewCompat.setOnApplyWindowInsetsListener(this) { _, insets ->
      val types = WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
      systemInsets = insets.getInsets(types)
      updatePadding()
      insets
    }
  }

  fun updateHeader(
    screen: HybridNavigationScreen,
    canGoBack: Boolean,
    onBack: View.OnClickListener?,
  ): Boolean {
    val title = screen.title
    val tint = screen.headerTintArgb
    val shown = screen.headerShown
    actions.update(screen)
    if (transparent != screen.headerTransparent) {
      transparent = screen.headerTransparent
      if (shown) updateBackground()
      updatePadding()
    }
    toolbar.title = headerTitle(title.orEmpty(), tint)
    if (canGoBack != (toolbar.navigationIcon != null) || (canGoBack && tint != navigationIconTint)) {
      if (canGoBack) {
        toolbar.setNavigationIcon(com.margelo.nitroui.runtime.R.drawable.nitro_arrow_back)
        if (tint != null) toolbar.navigationIcon?.mutate()?.setTint(tint)
      } else {
        toolbar.navigationIcon = null
      }
      navigationIconTint = tint
    }
    toolbar.setNavigationOnClickListener(onBack)
    val visibility = if (shown) VISIBLE else GONE
    if (toolbar.visibility == visibility) return false
    toolbar.visibility = visibility
    updateBackground()
    updatePadding()
    return true
  }

  fun clearBackAction() {
    toolbar.setNavigationOnClickListener(null)
  }

  private fun headerTitle(title: String, tint: Int?): CharSequence {
    if (tint == null) return title
    val styled = SpannableString(title)
    styled.setSpan(ForegroundColorSpan(tint), 0, title.length, Spanned.SPAN_INCLUSIVE_INCLUSIVE)
    return styled
  }

  private fun updateBackground() {
    if (toolbar.visibility == VISIBLE && !transparent) setBackgroundColor(headerBackground) else background = null
  }

  private fun updatePadding() {
    val shown = toolbar.visibility == VISIBLE
    val insets = if (shown) systemInsets else Insets.NONE
    // A transparent header leaves the status bar to the content, which starts at the top edge.
    val overlays = shown && transparent
    setPadding(insets.left, if (overlays) 0 else insets.top, insets.right, 0)
    (toolbar.layoutParams as LayoutParams).topMargin = if (overlays) insets.top else 0
    (content.layoutParams as LayoutParams).topMargin = if (overlays) -(toolbarHeight + insets.top) else 0
    requestLayout()
  }

  override fun dispatchTouchEvent(event: MotionEvent): Boolean {
    return isEnabled && super.dispatchTouchEvent(event)
  }
}
