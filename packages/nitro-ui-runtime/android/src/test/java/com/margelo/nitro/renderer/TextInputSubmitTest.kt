package com.margelo.nitro.renderer

import android.view.View.MeasureSpec
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputConnection
import android.widget.EditText
import android.widget.LinearLayout
import androidx.fragment.app.FragmentActivity
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.navigation.ShadowLayoutNode
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.LooperMode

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
    root.addView(editor, 1)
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
