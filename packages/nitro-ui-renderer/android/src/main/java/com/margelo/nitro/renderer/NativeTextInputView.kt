package com.margelo.nitro.renderer

import android.content.Context
import android.graphics.Rect
import android.text.Editable
import android.text.Selection
import android.text.SpannableStringBuilder
import android.text.TextWatcher
import android.view.KeyEvent
import android.view.inputmethod.BaseInputConnection
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputConnection
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import android.widget.TextView

internal class NativeTextInputView(context: Context) : EditText(context) {
  var decideEdit: ((String, String) -> String)? = null
  var onNativeChange: (() -> Unit)? = null
  var onReturn: (() -> Boolean)? = null
  var submitsOnReturn = false
  var applyingText = false
  // Counted because a blur outside touch mode can hand focus straight back to this field.
  var focusLosses = 0
    private set
  private var mutationDepth = 0
  private var compositionStart: String? = null
  private var restartPending = false
  private var enterDown = false

  private val isComposing: Boolean
    get() = compositionStart != null || markedRange != null

  init {
    val factory =
      object : Editable.Factory() {
        override fun newEditable(source: CharSequence): Editable =
          DecisionEditable(source, this@NativeTextInputView)
      }
    setEditableFactory(factory)
    addTextChangedListener(
      object : TextWatcher {
        override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}

        override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {}

        override fun afterTextChanged(s: Editable?) = changed()
      }
    )
  }

  val markedRange: TextRange?
    get() {
      val editable = text ?: return null
      val start = BaseInputConnection.getComposingSpanStart(editable)
      val end = BaseInputConnection.getComposingSpanEnd(editable)
      if (start < 0 || end < 0) return null
      val first = minOf(start, end).toDouble()
      val last = maxOf(start, end).toDouble()
      return TextRange(first, last)
    }

  override fun setText(text: CharSequence?, type: TextView.BufferType?) {
    val current = getText()?.toString() ?: ""
    val proposed = text?.toString() ?: ""
    val accepted = acceptedText(current, proposed)
    super.setText(accepted, type)
  }

  override fun onFocusChanged(focused: Boolean, direction: Int, previouslyFocusedRect: Rect?) {
    super.onFocusChanged(focused, direction, previouslyFocusedRect)
    if (focused) return
    focusLosses++
    enterDown = false
  }

  override fun onKeyDown(keyCode: Int, event: KeyEvent): Boolean {
    if (isEnter(keyCode)) {
      // Holding Enter after it moved focus here must not add lines.
      if (event.repeatCount > 0 && enterDown == false) return true
      enterDown = true
    }
    return super.onKeyDown(keyCode, event)
  }

  // The key down can go to the field that was focused before, or to a keyboard that handles or replays
  // it later. TextView moves focus on any Enter key up, so ignore one without its key down.
  override fun onKeyUp(keyCode: Int, event: KeyEvent): Boolean {
    if (isEnter(keyCode)) {
      val paired = enterDown
      enterDown = false
      if (paired == false && submitsOnReturn) return true
    }
    return super.onKeyUp(keyCode, event)
  }

  private fun isEnter(keyCode: Int): Boolean =
    keyCode == KeyEvent.KEYCODE_ENTER || keyCode == KeyEvent.KEYCODE_NUMPAD_ENTER

  override fun onSelectionChanged(selStart: Int, selEnd: Int) {
    super.onSelectionChanged(selStart, selEnd)
    changed()
  }

  private fun changed() {
    if (applyingText || mutationDepth > 0) return
    if (markedRange == null) decideComposition()
    onNativeChange?.invoke()
    if (restartPending && isComposing == false) post(::restartPendingInput)
  }

  // Restarting drops the composition without reporting it, so wait until it ends.
  internal fun restartInput() {
    if (hasFocus() == false) return
    if (isComposing) {
      restartPending = true
      return
    }
    context.getSystemService(InputMethodManager::class.java).restartInput(this)
  }

  // Posted, so keyboard calls that follow the end of a composition still reach this connection.
  private fun restartPendingInput() {
    if (restartPending == false) return
    restartPending = false
    restartInput()
  }

  private fun decideComposition() {
    val original = compositionStart ?: return
    compositionStart = null
    val proposed = text.toString()
    val accepted = decideEdit?.invoke(original, proposed) ?: proposed
    if (accepted != proposed) replaceText(accepted)
  }

  internal fun finishComposition() {
    val editable = text ?: return
    val composing = markedRange != null
    BaseInputConnection.removeComposingSpans(editable)
    // A batch edit holds back the edit decision and the change report. Deliver both before submit.
    decideComposition()
    onNativeChange?.invoke()
    if (composing) context.getSystemService(InputMethodManager::class.java).restartInput(this)
  }

  internal fun beginMutation(composing: Boolean = false) {
    if (composing && compositionStart == null) compositionStart = text.toString()
    mutationDepth++
  }

  internal fun endMutation() {
    mutationDepth--
    changed()
  }

  internal fun acceptedText(current: String, proposed: String): String {
    if (applyingText || isComposing) return proposed
    return decideEdit?.invoke(current, proposed) ?: proposed
  }

  fun replaceText(value: String, caret: Int? = null) {
    val previousStart = selectionStart
    val previousEnd = selectionEnd
    applyingText = true
    try {
      setText(value)
      val start = caret ?: previousStart
      val end = caret ?: previousEnd
      if (start >= 0 && end >= 0) {
        val first = start.coerceAtMost(value.length)
        val last = end.coerceAtMost(value.length)
        setSelection(first, last)
      }
    } finally {
      applyingText = false
    }
  }

  override fun onCreateInputConnection(outAttrs: EditorInfo): InputConnection? {
    restartPending = false
    val connection = super.onCreateInputConnection(outAttrs) ?: return null
    if (submitsOnReturn) {
      outAttrs.imeOptions = outAttrs.imeOptions and EditorInfo.IME_FLAG_NO_ENTER_ACTION.inv()
    }
    return TextInputConnection(connection, this)
  }
}

private class DecisionEditable(source: CharSequence, private val editor: NativeTextInputView) :
  SpannableStringBuilder(source) {
  override fun replace(
    start: Int,
    end: Int,
    source: CharSequence,
    sourceStart: Int,
    sourceEnd: Int,
  ): SpannableStringBuilder {
    val current = toString()
    val replacement = source.subSequence(sourceStart, sourceEnd)
    val proposed = current.replaceRange(start, end, replacement)
    val accepted = editor.acceptedText(current, proposed)
    if (accepted == current && accepted != proposed) return this
    editor.beginMutation()
    try {
      if (accepted == proposed) return super.replace(start, end, source, sourceStart, sourceEnd)
      super.replace(0, length, accepted, 0, accepted.length)
      val lengthChange = accepted.length - proposed.length
      val editEnd = start + sourceEnd - sourceStart
      val caret = (editEnd + lengthChange).coerceIn(0, accepted.length)
      Selection.setSelection(this, caret)
      return this
    } finally {
      editor.endMutation()
    }
  }
}
