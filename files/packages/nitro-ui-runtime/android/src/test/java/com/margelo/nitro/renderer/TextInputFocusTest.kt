package com.margelo.nitro.renderer

import android.os.Looper
import android.view.View
import android.view.inputmethod.InputMethodManager
import android.widget.FrameLayout
import androidx.fragment.app.FragmentActivity
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.navigation.ShadowLayoutNode
import org.junit.After
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.LooperMode

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowLayoutNode::class])
@LooperMode(LooperMode.Mode.PAUSED)
class TextInputFocusTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()
  private val root = FrameLayout(activity)

  @Before fun attachHost() {
    activity.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    controller.setup()
    activity.setContentView(root)
    AndroidHost.attach(activity) {}
    RuntimeResources.setActive(true)
    controller.windowFocusChanged(true)
    idle()
  }

  @After fun detachHost() {
    controller.pause()
    controller.stop()
    controller.destroy()
    AndroidHost.detach(activity, preserve = false)
    RuntimeResources.close()
  }

  private fun idle() = shadowOf(Looper.getMainLooper()).idle()

  private fun keyboardShown(): Boolean {
    val imm = activity.getSystemService(InputMethodManager::class.java)
    return shadowOf(imm).isSoftInputVisible
  }

  private fun newInput(): HybridTextInput = HybridTextInput.create(false)

  private fun viewOf(input: HybridTextInput): View = input.nativeState.view

  @Test fun detachedInputWaitsAndFocusesOnAttach() {
    val input = newInput()
    assertTrue("focus() on a never-attached input should return true", input.focus())
    assertFalse("input must not be focused before attach", input.isFocused)
    root.addView(viewOf(input))
    assertTrue("input should take focus when attached", input.isFocused)
    idle()
    assertTrue("keyboard should be shown after the loop tick", keyboardShown())
  }

  @Test fun detachedInputUnderHiddenParentSkipsFocusOnAttach() {
    val input = newInput()
    val parent = FrameLayout(activity)
    parent.visibility = View.GONE
    parent.addView(viewOf(input))
    assertTrue("focus() on a never-attached input should return true", input.focus())
    root.addView(parent)
    assertFalse("input attached under a hidden parent must not take focus", input.isFocused)
    parent.visibility = View.VISIBLE
    idle()
    assertFalse("dropped request must not focus later when shown", input.isFocused)
    assertFalse("keyboard must not be shown", keyboardShown())
  }

  @Test fun previouslyAttachedInputReturnsFalseWhileDetached() {
    val input = newInput()
    root.addView(viewOf(input))
    root.removeView(viewOf(input))
    assertFalse("focus() on a previously attached, detached input should return false", input.focus())
    root.addView(viewOf(input))
    assertFalse("previously attached input must not focus on reattach", input.isFocused)
  }

  @Test fun blurCancelsWaitingFocus() {
    val input = newInput()
    assertTrue("focus() before attach should return true", input.focus())
    input.blur()
    root.addView(viewOf(input))
    idle()
    assertFalse("blur() should cancel the waiting focus", input.isFocused)
    assertFalse("keyboard must not be shown after blur", keyboardShown())
  }

  @Test fun attachedInputUnderHiddenParentReturnsFalse() {
    val input = newInput()
    val parent = FrameLayout(activity)
    parent.addView(viewOf(input))
    root.addView(parent)
    parent.visibility = View.GONE
    assertFalse("focus() on an attached but hidden input should return false", input.focus())
    assertFalse("hidden input must not be focused", input.isFocused)
  }

  @Test fun attachedVisibleInputFocusesAndShowsKeyboard() {
    val input = newInput()
    root.addView(viewOf(input))
    assertTrue("focus() on attached visible input should return true", input.focus())
    assertTrue("attached visible input should be focused", input.isFocused)
    idle()
    assertTrue("keyboard should be shown", keyboardShown())
  }

  @Test fun keyboardWaitsForWindowFocus() {
    controller.windowFocusChanged(false)
    idle()
    val input = newInput()
    assertTrue("focus() before attach should return true", input.focus())
    root.addView(viewOf(input))
    idle()
    assertTrue("input should be focused on attach", input.isFocused)
    assertFalse("keyboard must wait for window focus", keyboardShown())
    controller.windowFocusChanged(true)
    idle()
    assertTrue("keyboard should show once the window gains focus", keyboardShown())
  }

  @Test fun blurCancelsKeyboardWaitingForWindowFocus() {
    controller.windowFocusChanged(false)
    idle()
    val input = newInput()
    root.addView(viewOf(input))
    assertTrue("focus() on attached input without window focus should return true", input.focus())
    idle()
    assertFalse("keyboard must wait for window focus before blur", keyboardShown())
    input.blur()
    controller.windowFocusChanged(true)
    idle()
    // isFocused is not asserted: clearFocus() lets Android move focus back to the first focusable view.
    assertFalse("blur() should cancel the keyboard waiting for window focus", keyboardShown())
  }
}
