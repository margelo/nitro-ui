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
  private lateinit var input: HybridTextInput
  private lateinit var editor: EditText
  private lateinit var previous: EditText
  private lateinit var next: EditText

  @Before fun mountInputs() {
    activity.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    controller.setup()
    val root = LinearLayout(activity)
    root.orientation = LinearLayout.VERTICAL
    activity.setContentView(root)
    AndroidHost.attach(activity) {}
    RuntimeResources.setActive(true)

    input = HybridTextInput.create(multiline = true)
    editor = input.nativeState.view as EditText
    previous = EditText(activity)
    next = EditText(activity)
    root.addView(previous)
    root.addView(editor)
    root.addView(next)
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

  @Test fun previousMovesFocusWithoutSendingDraft() {
    val info = EditorInfo()
    val connection = composer(info)
    val previousFlag = info.imeOptions and EditorInfo.IME_FLAG_NAVIGATE_PREVIOUS
    assertEquals(EditorInfo.IME_FLAG_NAVIGATE_PREVIOUS, previousFlag)
    connection.performEditorAction(EditorInfo.IME_ACTION_PREVIOUS)
    assertEquals(0, submitted.size)
    assertTrue(previous.isFocused)
  }

  @Test fun nextDoesNotSubmitDefaultMultilineField() {
    val connection = connection()
    connection.performEditorAction(EditorInfo.IME_ACTION_NEXT)
    assertEquals(0, submitted.size)
    assertTrue(next.isFocused)
  }

  @Test fun nextDoesNotSubmitExplicitNewlineField() {
    input.submitBehavior = TextInputSubmitBehavior.NEWLINE
    val connection = connection()
    connection.performEditorAction(EditorInfo.IME_ACTION_NEXT)
    assertEquals(0, submitted.size)
    assertTrue(next.isFocused)
  }

  @Test fun commitNewlineSubmitsDraft() {
    val connection = composer()
    connection.commitText("\n", 1)
    assertEquals("draft", input.text)
    val sent = submitted.single()
    assertEquals("draft", sent)
  }

  @Test fun commitNewlineWithTextAttributeSubmitsDraft() {
    val connection = composer()
    connection.commitText("\n", 1, null)
    assertEquals("draft", input.text)
    val sent = submitted.single()
    assertEquals("draft", sent)
  }
}
