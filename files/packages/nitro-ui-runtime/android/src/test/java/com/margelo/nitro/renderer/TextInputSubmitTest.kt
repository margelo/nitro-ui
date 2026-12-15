package com.margelo.nitro.renderer

import android.os.Looper
import android.os.SystemClock
import android.view.KeyEvent
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputConnection
import android.widget.LinearLayout
import androidx.fragment.app.FragmentActivity
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.navigation.ShadowLayoutNode
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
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
class TextInputSubmitTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()
  private val root = LinearLayout(activity)
  private val submitted = mutableListOf<TextInputChange>()

  @Before fun attachHost() {
    activity.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    controller.setup()
    root.orientation = LinearLayout.VERTICAL
    activity.setContentView(root)
    AndroidHost.attach(activity) {}
    RuntimeResources.setActive(true)
  }

  @After fun detachHost() {
    controller.pause()
    controller.stop()
    controller.destroy()
    AndroidHost.detach(activity, preserve = false)
    RuntimeResources.close()
  }

  private fun mount(multiline: Boolean, listen: Boolean = true): HybridTextInput {
    val input = HybridTextInput.create(multiline)
    root.addView(input.nativeState.view, LinearLayout.LayoutParams(600, 200))
    if (listen) {
      input.addOnSubmitEditingListener(Callback.native { change: TextInputChange -> submitted += change })
    }
    return input
  }

  private fun editorOf(input: HybridTextInput) = input.nativeState.view as NativeTextInputView

  private fun connect(input: HybridTextInput): Pair<EditorInfo, InputConnection> {
    val info = EditorInfo()
    val connection = editorOf(input).onCreateInputConnection(info) ?: error("no input connection")
    return info to connection
  }

  private fun idle() = shadowOf(Looper.getMainLooper()).idle()
  private fun texts() = submitted.map { it.text }

  private fun key(action: Int, repeat: Int = 0): KeyEvent {
    val now = SystemClock.uptimeMillis()
    return KeyEvent(now, now, action, KeyEvent.KEYCODE_ENTER, repeat)
  }

  @Test fun singleLineDoneActionSubmitsOnceAndBlurs() {
    val input = mount(multiline = false)
    assertTrue("focus", input.focus())
    val (info, connection) = connect(input)
    assertEquals("imeOptions=${info.imeOptions}", 0, info.imeOptions and EditorInfo.IME_FLAG_NO_ENTER_ACTION)
    connection.commitText("hello", 1)
    connection.performEditorAction(EditorInfo.IME_ACTION_DONE)
    idle()
    assertEquals(listOf("hello"), texts())
    assertFalse("Expected blurAndSubmit to end editing", input.isFocused)
  }

  @Test fun singleLineCommittedNewlineSubmitsInsteadOfInserting() {
    val input = mount(multiline = false)
    input.focus()
    val (_, connection) = connect(input)
    connection.commitText("abc", 1)
    connection.commitText("\n", 1)
    idle()
    assertEquals(listOf("abc"), texts())
    assertEquals("abc", input.text)
    assertFalse(input.isFocused)
  }

  @Test fun composingWordIsCommittedBeforeSubmit() {
    val input = mount(multiline = false)
    input.focus()
    val (_, connection) = connect(input)
    connection.commitText("wor", 1)
    connection.setComposingText("ld", 1)
    assertNotNull("Expected marked text while composing", input.markedTextRange)
    connection.performEditorAction(EditorInfo.IME_ACTION_DONE)
    idle()
    assertEquals(listOf("world"), texts())
    assertNull("Submitted change should have no marked range", submitted.single().markedTextRange)
    assertEquals("world", input.text)
    assertNull(input.markedTextRange)
  }

  @Test fun multilineDefaultInsertsNewlineAndDoesNotSubmit() {
    val input = mount(multiline = true)
    input.focus()
    val (info, connection) = connect(input)
    assertTrue("multiline newline should keep NO_ENTER_ACTION, imeOptions=${info.imeOptions}",
      info.imeOptions and EditorInfo.IME_FLAG_NO_ENTER_ACTION != 0)
    connection.commitText("a", 1)
    connection.commitText("\n", 1)
    editorOf(input).dispatchKeyEvent(key(KeyEvent.ACTION_DOWN))
    editorOf(input).dispatchKeyEvent(key(KeyEvent.ACTION_UP))
    idle()
    assertEquals("a\n\n", input.text)
    assertTrue("Expected no submit, got ${texts()}", submitted.isEmpty())
    assertTrue(input.isFocused)
  }

  @Test fun multilineSubmitSendsAndKeepsFocusAndText() {
    val input = mount(multiline = true)
    input.submitBehavior = TextInputSubmitBehavior.SUBMIT
    input.enterKeyHint = TextInputEnterKeyHint.SEND
    input.focus()
    val (info, connection) = connect(input)
    assertEquals("imeOptions=${info.imeOptions}", EditorInfo.IME_ACTION_SEND, info.imeOptions and EditorInfo.IME_MASK_ACTION)
    assertEquals("imeOptions=${info.imeOptions}", 0, info.imeOptions and EditorInfo.IME_FLAG_NO_ENTER_ACTION)
    connection.commitText("hi", 1)
    connection.commitText("\n", 1)
    connection.performEditorAction(EditorInfo.IME_ACTION_SEND)
    idle()
    assertEquals(listOf("hi", "hi"), texts())
    assertEquals("hi", input.text)
    assertTrue("submit should keep focus", input.isFocused)
  }

  @Test fun hardwareEnterWithRepeatSubmitsOnce() {
    val input = mount(multiline = true)
    input.submitBehavior = TextInputSubmitBehavior.SUBMIT
    input.focus()
    val (_, connection) = connect(input)
    connection.commitText("x", 1)
    val editor = editorOf(input)
    editor.dispatchKeyEvent(key(KeyEvent.ACTION_DOWN))
    editor.dispatchKeyEvent(key(KeyEvent.ACTION_DOWN, repeat = 1))
    editor.dispatchKeyEvent(key(KeyEvent.ACTION_UP))
    idle()
    assertEquals(listOf("x"), texts())
    assertEquals("x", input.text)
    assertTrue(input.isFocused)
  }

  @Test fun hardwareEnterBlurAndSubmitSubmitsOnce() {
    val input = mount(multiline = false)
    input.focus()
    val (_, connection) = connect(input)
    connection.commitText("q", 1)
    val editor = editorOf(input)
    editor.dispatchKeyEvent(key(KeyEvent.ACTION_DOWN))
    editor.dispatchKeyEvent(key(KeyEvent.ACTION_UP))
    idle()
    assertEquals(listOf("q"), texts())
    assertEquals("q", input.text)
    assertFalse(input.isFocused)
  }

  @Test fun defaultNextActionSubmitsAndMovesFocus() {
    val first = mount(multiline = false)
    val second = mount(multiline = false, listen = false)
    idle()
    first.focus()
    val (info, connection) = connect(first)
    assertEquals("imeOptions=${info.imeOptions}", EditorInfo.IME_ACTION_NEXT, info.imeOptions and EditorInfo.IME_MASK_ACTION)
    connection.commitText("one", 1)
    connection.performEditorAction(EditorInfo.IME_ACTION_NEXT)
    idle()
    assertEquals(listOf("one"), texts())
    assertTrue("Expected focus to move to the next field", second.isFocused)
  }
}
