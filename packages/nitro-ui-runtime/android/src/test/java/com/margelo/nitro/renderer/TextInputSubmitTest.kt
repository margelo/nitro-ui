package com.margelo.nitro.renderer

import android.view.KeyEvent
import android.view.View
import android.view.View.MeasureSpec
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputConnection
import android.view.inputmethod.InputMethodManager
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import androidx.fragment.app.FragmentActivity
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.navigation.ShadowLayoutNode
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.Implementation
import org.robolectric.annotation.Implements
import org.robolectric.annotation.LooperMode
import org.robolectric.shadow.api.Shadow
import org.robolectric.shadows.ShadowInputMethodManager

// Android opens the new connection, then closes the old one, which drops its composition.
@Implements(InputMethodManager::class)
class ShadowRestartingInput : ShadowInputMethodManager() {
  var connection: InputConnection? = null
  var info = EditorInfo()

  @Implementation
  public override fun restartInput(view: View) {
    val previous = connection
    info = EditorInfo()
    connection = view.onCreateInputConnection(info)
    previous?.closeConnection()
  }
}

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowLayoutNode::class])
@LooperMode(LooperMode.Mode.PAUSED)
class TextInputSubmitTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()
  private val submitted = mutableListOf<String>()
  private lateinit var root: LinearLayout
  private lateinit var input: HybridTextInput
  private lateinit var editor: EditText
  private lateinit var previous: EditText
  private lateinit var next: EditText

  @Before fun mountInputs() {
    activity.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    controller.setup()
    root = LinearLayout(activity)
    root.orientation = LinearLayout.VERTICAL
    activity.setContentView(root)
    AndroidHost.attach(activity) {}
    RuntimeResources.setActive(true)

    previous = EditText(activity)
    next = EditText(activity)
    root.addView(previous)
    root.addView(next)
    mount(multiline = true)
  }

  private fun mount(multiline: Boolean) {
    if (::editor.isInitialized) root.removeView(editor)
    input = HybridTextInput.create(multiline)
    editor = input.nativeState.view as EditText
    root.addView(editor, root.indexOfChild(previous) + 1)
    val size = MeasureSpec.makeMeasureSpec(900, MeasureSpec.EXACTLY)
    root.measure(size, size)
    root.layout(0, 0, 900, 900)
    val focused = editor.requestFocus()
    assertTrue(focused)

    val onSubmit = Callback.native { change: TextInputChange ->
      submitted += change.text
    }
    input.addOnSubmitEditingListener(onSubmit)
  }

  @After fun detachHost() {
    controller.pause()
    controller.stop()
    controller.destroy()
    AndroidHost.detach(activity, preserve = false)
    RuntimeResources.close()
  }

  private fun connection(info: EditorInfo = EditorInfo()): InputConnection {
    return editor.onCreateInputConnection(info) ?: error("No input connection")
  }

  private fun composer(info: EditorInfo = EditorInfo()): InputConnection {
    input.enterKeyHint = TextInputEnterKeyHint.SEND
    input.submitBehavior = TextInputSubmitBehavior.SUBMIT
    input.setText("draft")
    editor.setSelection(input.text.length)
    return connection(info)
  }

  private fun startRejectedEdit(): InputConnection {
    input.enterKeyHint = TextInputEnterKeyHint.SEND
    input.submitBehavior = TextInputSubmitBehavior.SUBMIT
    val reject = Callback.native { edit: TextInputEdit -> edit.text }
    input.setOnBeforeTextChange(reject)
    val connection = connection()
    connection.setComposingText("blocked", 1)
    assertEquals("blocked", input.text)
    return connection
  }

  private fun startKeyboard(): ShadowRestartingInput {
    val manager = activity.getSystemService(InputMethodManager::class.java)
    val keyboard = Shadow.extract<ShadowRestartingInput>(manager)
    manager.restartInput(editor)
    return keyboard
  }

  private fun pressEnter(repeats: Int = 0) {
    val code = KeyEvent.KEYCODE_ENTER
    for (repeat in 0..repeats) {
      root.dispatchKeyEvent(KeyEvent(0, 0, KeyEvent.ACTION_DOWN, code, repeat))
    }
    releaseEnter()
  }

  private fun replaceWithInput(field: EditText, multiline: Boolean = false): EditText {
    val index = root.indexOfChild(field)
    root.removeView(field)
    val replacement = HybridTextInput.create(multiline).nativeState.view as EditText
    root.addView(replacement, index)
    return replacement
  }

  private fun releaseEnter() {
    root.dispatchKeyEvent(KeyEvent(0, 0, KeyEvent.ACTION_UP, KeyEvent.KEYCODE_ENTER, 0))
  }

  private fun idle() = shadowOf(activity.mainLooper).idle()

  @Config(shadows = [ShadowRestartingInput::class])
  @Test fun enterKeyHintChangeKeepsComposingSyllable() {
    input.submitBehavior = TextInputSubmitBehavior.SUBMIT
    val edits = mutableListOf<TextInputEdit>()
    val accept = Callback.native { edit: TextInputEdit ->
      edits += edit
      edit.proposedText
    }
    input.setOnBeforeTextChange(accept)
    val keyboard = startKeyboard()
    keyboard.connection?.setComposingText("ㅎ", 1)
    input.enterKeyHint = TextInputEnterKeyHint.SEND
    idle()
    keyboard.connection?.setComposingText("하", 1)
    assertEquals("하", input.text)
    assertEquals(0, edits.size)

    keyboard.connection?.finishComposingText()
    idle()
    val expected = listOf(TextInputEdit("", "하"))
    assertEquals(expected, edits)
    val action = keyboard.info.imeOptions and EditorInfo.IME_MASK_ACTION
    assertEquals(EditorInfo.IME_ACTION_SEND, action)
  }

  @Config(shadows = [ShadowRestartingInput::class])
  @Test fun submitBehaviorChangeWaitsForNextComposition() {
    val keyboard = startKeyboard()
    val connection = keyboard.connection
    connection?.setComposingText("하", 1)
    input.submitBehavior = TextInputSubmitBehavior.SUBMIT
    connection?.commitText("하", 1)
    connection?.setComposingText("ㄴ", 1)
    idle()
    assertEquals("하ㄴ", input.text)
    assertEquals(TextRange(1.0, 2.0), input.markedTextRange)

    connection?.finishComposingText()
    idle()
    val enterFlag = keyboard.info.imeOptions and EditorInfo.IME_FLAG_NO_ENTER_ACTION
    assertEquals(0, enterFlag)
  }

  @Config(shadows = [ShadowRestartingInput::class])
  @Test fun submitBehaviorChangeAppliesDeferredTextWhenCompositionEnds() {
    val keyboard = startKeyboard()
    keyboard.connection?.setComposingText("하", 1)
    input.setText("draft")
    input.submitBehavior = TextInputSubmitBehavior.SUBMIT
    assertEquals("하", input.text)
    assertEquals(TextRange(0.0, 1.0), input.markedTextRange)
    keyboard.connection?.finishComposingText()
    assertEquals("draft", input.text)
  }

  @Test fun sendAfterCompositionUsesAcceptedText() {
    val connection = startRejectedEdit()
    connection.finishComposingText()
    connection.performEditorAction(EditorInfo.IME_ACTION_SEND)
    assertEquals("", input.text)
    val sent = submitted.single()
    assertEquals("", sent)
  }

  @Test fun sendInsideBatchUsesAcceptedText() {
    val connection = startRejectedEdit()
    connection.beginBatchEdit()
    connection.finishComposingText()
    connection.performEditorAction(EditorInfo.IME_ACTION_SEND)
    connection.endBatchEdit()
    assertEquals("", input.text)
    val sent = submitted.single()
    assertEquals("", sent)
  }

  @Test fun sendAfterCommitInsideBatchUsesAcceptedText() {
    val connection = startRejectedEdit()
    connection.beginBatchEdit()
    connection.commitText("blocked", 1)
    connection.performEditorAction(EditorInfo.IME_ACTION_SEND)
    connection.endBatchEdit()
    assertEquals("", input.text)
    val sent = submitted.single()
    assertEquals("", sent)
  }

  @Test fun sendInsideBatchReportsCommittedTextBeforeSubmit() {
    val connection = composer()
    val events = mutableListOf<String>()
    val onChange = Callback.native { change: TextInputChange ->
      events += "changed ${change.text}"
    }
    input.addOnTextChangedListener(onChange)
    val clear = Callback.native { change: TextInputChange ->
      events += "submitted ${change.text}"
      input.setText("")
    }
    input.addOnSubmitEditingListener(clear)
    connection.beginBatchEdit()
    connection.commitText(" hello", 1)
    connection.performEditorAction(EditorInfo.IME_ACTION_SEND)
    connection.endBatchEdit()
    assertEquals("", input.text)
    val expected = listOf("changed draft hello", "submitted draft hello")
    assertEquals(expected, events)
  }

  @Test fun sendInsideBatchDecidesOnce() {
    val connection = startRejectedEdit()
    val edits = mutableListOf<TextInputEdit>()
    val accept = Callback.native { edit: TextInputEdit ->
      edits += edit
      edit.proposedText
    }
    input.setOnBeforeTextChange(accept)
    connection.beginBatchEdit()
    connection.finishComposingText()
    connection.performEditorAction(EditorInfo.IME_ACTION_SEND)
    connection.endBatchEdit()
    assertEquals("blocked", input.text)
    assertEquals(listOf("blocked"), submitted)
    val expected = listOf(TextInputEdit("", "blocked"))
    assertEquals(expected, edits)
  }

  // Android restarts input when the text is replaced and drops the keyboard's later endBatchEdit().
  @Test fun connectionClosedInsideBatchKeepsReportingChanges() {
    val connection = startRejectedEdit()
    connection.beginBatchEdit()
    connection.finishComposingText()
    connection.performEditorAction(EditorInfo.IME_ACTION_SEND)
    connection.closeConnection()
    input.setOnBeforeTextChange(null)
    val changes = mutableListOf<String>()
    val onChange = Callback.native { change: TextInputChange ->
      changes += change.text
    }
    input.addOnTextChangedListener(onChange)
    val restarted = connection()
    restarted.commitText("next", 1)
    assertEquals(listOf("next"), changes)
  }

  @Test fun previousMovesFocusWithoutSendingDraft() {
    val info = EditorInfo()
    val connection = composer(info)
    val previousFlag = info.imeOptions and EditorInfo.IME_FLAG_NAVIGATE_PREVIOUS
    assertEquals(EditorInfo.IME_FLAG_NAVIGATE_PREVIOUS, previousFlag)
    connection.performEditorAction(EditorInfo.IME_ACTION_PREVIOUS)
    assertEquals(0, submitted.size)
    assertTrue(previous.isFocused)
  }

  @Test fun nextDoesNotSubmitComposer() {
    val connection = composer()
    connection.performEditorAction(EditorInfo.IME_ACTION_NEXT)
    assertEquals(0, submitted.size)
    assertTrue(next.isFocused)
  }

  @Test fun sendStillSubmitsComposer() {
    val connection = composer()
    connection.performEditorAction(EditorInfo.IME_ACTION_SEND)
    assertEquals(listOf("draft"), submitted)
    assertTrue(editor.isFocused)
  }

  @Test fun nextDoesNotSubmitDefaultMultilineField() {
    val connection = connection()
    connection.performEditorAction(EditorInfo.IME_ACTION_NEXT)
    assertEquals(0, submitted.size)
    assertTrue(next.isFocused)
  }

  @Test fun previousDoesNotSubmitDefaultMultilineField() {
    val connection = connection()
    connection.performEditorAction(EditorInfo.IME_ACTION_PREVIOUS)
    assertEquals(0, submitted.size)
    assertTrue(previous.isFocused)
  }

  @Test fun nextDoesNotSubmitExplicitNewlineField() {
    input.submitBehavior = TextInputSubmitBehavior.NEWLINE
    val connection = connection()
    connection.performEditorAction(EditorInfo.IME_ACTION_NEXT)
    assertEquals(0, submitted.size)
    assertTrue(next.isFocused)
  }

  @Test fun nextKeyOfMultilineFieldWithSubmitBehaviorSubmits() {
    input.submitBehavior = TextInputSubmitBehavior.SUBMIT
    input.setText("draft")
    val connection = connection()
    connection.performEditorAction(EditorInfo.IME_ACTION_NEXT)
    assertEquals(listOf("draft"), submitted)
  }

  @Test fun nextSubmitsAndMovesFocusInDefaultSingleLineField() {
    mount(multiline = false)
    input.setText("query")
    val connection = connection()
    connection.performEditorAction(EditorInfo.IME_ACTION_NEXT)
    assertEquals(listOf("query"), submitted)
    assertTrue(next.isFocused)
  }

  @Test fun hardwareEnterSubmitsAndMovesFocusInDefaultSingleLineField() {
    mount(multiline = false)
    input.setText("query")
    pressEnter(repeats = 1)
    assertEquals(listOf("query"), submitted)
    assertTrue(next.isFocused)
  }

  @Test fun hardwareEnterKeepsFocusThatSubmitMovedToNextField() {
    next = replaceWithInput(next)
    root.addView(EditText(activity))
    mount(multiline = false)
    val focusNext = Callback.native { _: TextInputChange ->
      next.requestFocus()
      Unit
    }
    input.addOnSubmitEditingListener(focusNext)
    pressEnter()
    assertTrue(next.isFocused)
  }

  @Test fun hardwareEnterSubmitsAndBlursLastDefaultSingleLineField() {
    root.removeView(next)
    mount(multiline = false)
    input.setText("query")
    pressEnter()
    assertEquals(listOf("query"), submitted)
    assertFalse(editor.isFocused)
  }

  @Test fun hardwareEnterEndsEditingWhenOnlyAButtonFollows() {
    root.removeView(next)
    val button = Button(activity)
    button.isFocusableInTouchMode = true
    root.addView(button)
    mount(multiline = false)
    input.setText("query")
    val keyboard = shadowOf(activity.getSystemService(InputMethodManager::class.java))
    input.focus()
    assertTrue(keyboard.isSoftInputVisible)
    pressEnter()
    assertEquals(listOf("query"), submitted)
    assertFalse(editor.isFocused)
    assertFalse(keyboard.isSoftInputVisible)
  }

  // Gboard takes the key down, leaves the key up, then commits the word and a line break.
  @Test fun hardwareEnterWhileComposingSubmitsAndMovesFocus() {
    mount(multiline = false)
    val connection = connection()
    connection.setComposingText("\uD55C", 1)
    releaseEnter()
    assertTrue(editor.isFocused)
    connection.commitText("\uD55C", 1)
    connection.commitText("\n", 1)
    assertEquals(listOf("\uD55C"), submitted)
    assertTrue(next.isFocused)
  }

  // Gboard can also replay the key down after the key up.
  @Test fun hardwareEnterReplayedAfterItsReleaseSubmitsOnce() {
    mount(multiline = false)
    input.setText("query")
    releaseEnter()
    root.dispatchKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_ENTER))
    assertEquals(listOf("query"), submitted)
    assertTrue(next.isFocused)
  }

  @Test fun composerSubmitsHardwareEnterReplayedAfterItsRelease() {
    composer()
    releaseEnter()
    root.dispatchKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_ENTER))
    assertEquals(listOf("draft"), submitted)
  }

  @Test fun heldHardwareEnterDoesNotAddLinesToNextField() {
    next = replaceWithInput(next, multiline = true)
    mount(multiline = false)
    pressEnter(repeats = 3)
    assertEquals(1, submitted.size)
    assertTrue(next.isFocused)
    assertEquals("", next.text.toString())
  }

  @Test fun hardwareEnterReleasedAfterFocusArrivesDoesNotSubmit() {
    mount(multiline = false)
    releaseEnter()
    assertEquals(0, submitted.size)
    assertTrue(editor.isFocused)
    pressEnter()
    assertEquals(1, submitted.size)
    assertTrue(next.isFocused)
  }

  private fun onSubmit(action: () -> Unit) {
    val callback = Callback.native { _: TextInputChange ->
      action()
      Unit
    }
    input.addOnSubmitEditingListener(callback)
  }

  @Test fun nextKeepsFocusThatSubmitMovedElsewhere() {
    mount(multiline = false)
    onSubmit { previous.requestFocus() }
    connection().performEditorAction(EditorInfo.IME_ACTION_NEXT)
    assertTrue(previous.isFocused)
  }

  @Test fun nextKeepsBlurFromSubmit() {
    mount(multiline = false)
    onSubmit { input.blur() }
    connection().performEditorAction(EditorInfo.IME_ACTION_NEXT)
    assertFalse(next.isFocused)
  }

  @Test fun hardwareEnterKeepsFocusThatSubmitMovedElsewhere() {
    mount(multiline = false)
    onSubmit { previous.requestFocus() }
    pressEnter()
    assertTrue(previous.isFocused)
  }

  // Outside touch mode, clearing focus hands it to the first focusable view, here the same field.
  @Test fun hardwareEnterDoesNotAdvanceAfterSubmitBlursFirstField() {
    root.removeView(previous)
    mount(multiline = false)
    onSubmit { input.blur() }
    pressEnter()
    assertFalse(next.isFocused)
  }

  @Test fun hardwareEnterDoesNotSkipSingleLineFieldFocusedBySubmit() {
    next = replaceWithInput(next)
    root.addView(EditText(activity))
    mount(multiline = false)
    input.enterKeyHint = TextInputEnterKeyHint.NEXT
    input.submitBehavior = TextInputSubmitBehavior.SUBMIT
    onSubmit { next.requestFocus() }
    pressEnter()
    assertEquals(1, submitted.size)
    assertTrue(next.isFocused)
  }

  // Outside touch mode, the blur hands focus to the first field, which must not see the key up.
  @Test fun hardwareEnterBlurDoesNotAdvanceFromFirstField() {
    previous = replaceWithInput(previous)
    mount(multiline = false)
    input.enterKeyHint = TextInputEnterKeyHint.SEARCH
    pressEnter()
    assertEquals(1, submitted.size)
    assertTrue(previous.isFocused)
  }

  @Test fun previousDoesNotSubmitDefaultSingleLineField() {
    mount(multiline = false)
    input.setText("query")
    val connection = connection()
    connection.performEditorAction(EditorInfo.IME_ACTION_PREVIOUS)
    assertEquals(0, submitted.size)
    assertTrue(previous.isFocused)
  }

  @Test fun previousDoesNotSubmitSingleLineFieldWithBehaviorOnly() {
    mount(multiline = false)
    input.submitBehavior = TextInputSubmitBehavior.SUBMIT
    input.setText("query")
    val connection = connection()
    connection.performEditorAction(EditorInfo.IME_ACTION_PREVIOUS)
    assertEquals(0, submitted.size)
    assertTrue(previous.isFocused)
  }

  @Test fun nextKeyOfSingleLineFieldWithBehaviorOnlySubmits() {
    mount(multiline = false)
    input.submitBehavior = TextInputSubmitBehavior.SUBMIT
    input.setText("query")
    val connection = connection()
    connection.performEditorAction(EditorInfo.IME_ACTION_NEXT)
    assertEquals(listOf("query"), submitted)
  }

  @Test fun previousKeyOfSingleLineFieldSubmits() {
    mount(multiline = false)
    input.enterKeyHint = TextInputEnterKeyHint.PREVIOUS
    input.submitBehavior = TextInputSubmitBehavior.SUBMIT
    input.setText("query")
    val connection = connection()
    connection.performEditorAction(EditorInfo.IME_ACTION_PREVIOUS)
    assertEquals(listOf("query"), submitted)
  }

  @Test fun nextControlDoesNotSubmitSingleLineSendField() {
    mount(multiline = false)
    input.enterKeyHint = TextInputEnterKeyHint.SEND
    input.submitBehavior = TextInputSubmitBehavior.SUBMIT
    input.setText("query")
    val connection = connection()
    connection.performEditorAction(EditorInfo.IME_ACTION_NEXT)
    assertEquals(0, submitted.size)
    assertTrue(next.isFocused)
  }

  @Test fun nextKeyOfSingleLineNextFieldSubmits() {
    mount(multiline = false)
    input.enterKeyHint = TextInputEnterKeyHint.NEXT
    input.submitBehavior = TextInputSubmitBehavior.SUBMIT
    input.setText("query")
    val connection = connection()
    connection.performEditorAction(EditorInfo.IME_ACTION_NEXT)
    assertEquals(listOf("query"), submitted)
  }

  @Test fun commitNewlineSubmitsDraft() {
    val connection = composer()
    connection.commitText("\n", 1)
    assertEquals("draft", input.text)
    assertEquals(listOf("draft"), submitted)
  }

  @Test fun commitNewlineWithTextAttributeSubmitsDraft() {
    val connection = composer()
    connection.commitText("\n", 1, null)
    assertEquals("draft", input.text)
    assertEquals(listOf("draft"), submitted)
  }

  @Test fun commitNewlineWithTextAttributeInsertsLineBreakWhenBehaviorIsNewline() {
    input.submitBehavior = TextInputSubmitBehavior.NEWLINE
    input.setText("draft")
    editor.setSelection(input.text.length)
    connection().commitText("\n", 1, null)
    assertEquals("draft\n", input.text)
    assertEquals(0, submitted.size)
  }
}
