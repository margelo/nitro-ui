package com.margelo.nitro.navigation

import android.content.Context
import com.margelo.nitro.core.Callback
import com.margelo.nitro.renderer.*
import kotlin.math.roundToInt

class HybridNavigationTabsAccessory
private constructor(
  internal val view: TabsAccessoryView,
  override val nativeState: ViewState,
) : HybridNavigationTabsAccessorySpec(), NativeView, ViewOperations by nativeState {
  init {
    nativeState.bind(this)
  }

  // The height of the content is the height of the accessory, and the bar never shows it inline.
  override val isSystemSized = false
  override val placement = TabsAccessoryPlacement.REGULAR

  // The tabs place the accessory above their bar, so only the size of the frame applies.
  override fun setFrame(frame: Frame) {
    nativeState.setFrame(Frame(0.0, 0.0, frame.width, frame.height))
    view.requestLayout()
  }

  override fun addOnChangeListener(listener: Callback<() -> Unit>): ListenerSubscription {
    val remove: Callback<() -> Unit> = Callback.native { Unit }
    return ListenerSubscription(remove)
  }

  companion object : HybridNavigationTabsAccessorySpec.Companion {
    override fun constructor(): HybridNavigationTabsAccessory {
      val view = TabsAccessoryView(AndroidHost.context)
      val state = ViewState(view)
      return HybridNavigationTabsAccessory(view, state)
    }
  }
}

/** Takes the height the layout engine gave its content when the tabs measure it. */
internal class TabsAccessoryView(context: Context) : NitroViewGroup(context) {
  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
    val state = tag as ViewState
    val height = (state.layoutFrame.height * resources.displayMetrics.density).roundToInt()
    super.onMeasure(widthMeasureSpec, MeasureSpec.makeMeasureSpec(height, MeasureSpec.EXACTLY))
  }
}
