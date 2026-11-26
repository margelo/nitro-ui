package com.margelo.nitro.renderer

import android.content.res.ColorStateList
import android.view.View
import android.widget.ProgressBar
import kotlin.math.roundToInt

class HybridActivityIndicator private constructor(
  private val indicator: ProgressBar,
  override val nativeState: ViewState
) : HybridActivityIndicatorSpec(), NativeView, ViewOperations by nativeState {
  init {
    nativeState.bind(this)
  }

  override var indicatorSize: ActivityIndicatorSize = ActivityIndicatorSize.SMALL
    set(value) {
      field = value
      val points = if (value == ActivityIndicatorSize.LARGE) 36 else 20
      val density = indicator.resources.displayMetrics.density
      val pixels = (density * points).roundToInt()
      indicator.minimumWidth = pixels
      indicator.minimumHeight = pixels
    }

  private val defaultTint = indicator.indeterminateTintList
  override fun setIndicatorColor(color: Double?) {
    val argb = color?.let(ViewState::colorToArgb)
    indicator.indeterminateTintList = argb?.let(ColorStateList::valueOf) ?: defaultTint
  }

  override var animating: Boolean
    get() = indicator.visibility == View.VISIBLE
    set(value) {
      indicator.visibility = if (value) View.VISIBLE else View.INVISIBLE
    }

  companion object : HybridActivityIndicatorSpec.Companion {
    override fun constructor(): HybridActivityIndicator {
      val indicator = ProgressBar(AndroidHost.context, null, android.R.attr.progressBarStyle)
      indicator.isIndeterminate = true
      val state = ViewState(indicator)
      return HybridActivityIndicator(indicator, state)
    }
  }
}
