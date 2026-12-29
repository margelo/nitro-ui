package com.margelo.nitro.renderer

import android.os.Build
import android.view.inputmethod.InputConnection
import android.view.inputmethod.InputConnectionWrapper
import android.view.inputmethod.TextAttribute
import androidx.annotation.RequiresApi

internal class TextInputConnection(
  target: InputConnection,
  private val editor: NativeTextInputView,
) : InputConnectionWrapper(target, false) {
  private inline fun mutate(composing: Boolean = false, action: () -> Boolean): Boolean {
    editor.beginMutation(composing)
    try {
      return action()
    } finally {
      editor.endMutation()
    }
  }

  private var batchDepth = 0

  override fun beginBatchEdit(): Boolean {
    val started = super.beginBatchEdit()
    if (started) {
      editor.beginMutation()
      batchDepth++
    }
    return started
  }

  override fun endBatchEdit(): Boolean {
    if (batchDepth == 0) return super.endBatchEdit()
    batchDepth--
    try {
      return super.endBatchEdit()
    } finally {
      editor.endMutation()
    }
  }

  // Android ignores endBatchEdit() from the keyboard after it closes the connection.
  override fun closeConnection() {
    super.closeConnection()
    while (batchDepth > 0) {
      batchDepth--
      editor.endMutation()
    }
  }

  override fun setComposingText(text: CharSequence?, newCursorPosition: Int) =
    mutate(true) { super.setComposingText(text, newCursorPosition) }

  override fun setComposingRegion(start: Int, end: Int) =
    mutate(true) { super.setComposingRegion(start, end) }

  override fun finishComposingText() = mutate { super.finishComposingText() }

  override fun commitText(text: CharSequence?, newCursorPosition: Int): Boolean {
    // Some keyboards commit "\n" for Return instead of sending an editor action.
    if (text?.toString() == "\n" && editor.onReturn?.invoke() == true) return true
    return mutate { super.commitText(text, newCursorPosition) }
  }

  override fun deleteSurroundingText(beforeLength: Int, afterLength: Int) = mutate {
    super.deleteSurroundingText(beforeLength, afterLength)
  }

  override fun deleteSurroundingTextInCodePoints(beforeLength: Int, afterLength: Int) = mutate {
    super.deleteSurroundingTextInCodePoints(beforeLength, afterLength)
  }

  override fun setSelection(start: Int, end: Int) = mutate { super.setSelection(start, end) }

  @RequiresApi(Build.VERSION_CODES.TIRAMISU)
  override fun setComposingText(
    text: CharSequence,
    newCursorPosition: Int,
    textAttribute: TextAttribute?,
  ) = mutate(true) { super.setComposingText(text, newCursorPosition, textAttribute) }

  @RequiresApi(Build.VERSION_CODES.TIRAMISU)
  override fun setComposingRegion(start: Int, end: Int, textAttribute: TextAttribute?) =
    mutate(true) { super.setComposingRegion(start, end, textAttribute) }

  @RequiresApi(Build.VERSION_CODES.TIRAMISU)
  override fun commitText(
    text: CharSequence,
    newCursorPosition: Int,
    textAttribute: TextAttribute?,
  ): Boolean {
    if (text.toString() == "\n" && editor.onReturn?.invoke() == true) return true
    return mutate { super.commitText(text, newCursorPosition, textAttribute) }
  }

  @RequiresApi(Build.VERSION_CODES.UPSIDE_DOWN_CAKE)
  override fun replaceText(
    start: Int,
    end: Int,
    text: CharSequence,
    newCursorPosition: Int,
    textAttribute: TextAttribute?,
  ) = mutate { super.replaceText(start, end, text, newCursorPosition, textAttribute) }
}
