package com.margelo.nitro.renderer

import android.graphics.Color
import android.text.InputType
import android.view.Gravity
import android.view.KeyEvent
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.ErrorSource
import com.margelo.nitro.core.UncaughtErrorReporter
import com.margelo.nitro.core.callOnUI
import com.margelo.nitro.core.callSync

class HybridTextInput
private constructor(
  private val editor: NativeTextInputView,
  override val multiline: Boolean,
  override val nativeState: ViewState,
) : HybridTextInputSpec(), NativeView, ViewOperations by nativeState {
  private var beforeChange: Callback<(TextInputEdit) -> String>? = null
  private var pendingText: String? = null
  private var previous: TextInputChange
  private val textListeners = mutableSetOf<Callback<(TextInputChange) -> Unit>>()
  private val selectionListeners = mutableSetOf<Callback<(TextInputChange) -> Unit>>()
  private val layoutListeners = mutableSetOf<Callback<() -> Unit>>()
  private val submitListeners = mutableSetOf<Callback<(TextInputChange) -> Unit>>()

  init {
    nativeState.bind(this)
    previous = snapshot()
    editor.decideEdit = { current, proposed ->
      val callback = beforeChange
      if (callback == null) proposed
      else {
        val edit = TextInputEdit(current, proposed)
        try {
          callback.callSync(edit)
        } catch (error: Throwable) {
          UncaughtErrorReporter.report(ErrorSource.UI_CALLBACK, error)
          current
        }
      }
    }
    editor.onNativeChange = ::didChange
    editor.onReturn = ::handleReturn
    editor.submitsOnReturn = multiline == false
    // Hardware Enter arrives as a key down and a key up. Submit once and consume both so no newline is inserted.
    editor.setOnEditorActionListener { _, actionId, event ->
      when {
        event == null -> handleImeAction(actionId)
        event.action != KeyEvent.ACTION_DOWN -> consumesReturn()
        event.repeatCount > 0 -> consumesReturn()
        else -> handleReturn()
      }
    }
  }

  override val text: String
    get() = editor.text.toString()

  override val selectedTextRange: TextRange?
    get() {
      val start = editor.selectionStart
      val end = editor.selectionEnd
      if (start < 0 || end < 0) return null
      val first = minOf(start, end).toDouble()
      val last = maxOf(start, end).toDouble()
      return TextRange(first, last)
    }

  override val markedTextRange: TextRange?
    get() = editor.markedRange

  override var placeholder: String?
    get() = editor.hint?.toString()
    set(value) {
      val current = placeholder
      if (current == value) return
      editor.hint = value
      contentSizeChanged()
    }

  override var enterKeyHint: TextInputEnterKeyHint? = null
    set(value) {
      if (field == value) return
      field = value
      editor.imeOptions = imeAction(value)
      restartInput()
    }

  override var submitBehavior: TextInputSubmitBehavior? = null
    set(value) {
      if (field == value) return
      field = value
      val submits = consumesReturn()
      if (editor.submitsOnReturn == submits) return
      editor.submitsOnReturn = submits
      restartInput()
    }

  override val isFocused: Boolean
    get() = editor.hasFocus()

  override fun setText(text: String) {
    if (this.text == text) {
      pendingText = null
      return
    }
    if (markedTextRange != null) {
      pendingText = text
      return
    }
    pendingText = null
    editor.replaceText(text)
    previous = snapshot()
    contentSizeChanged()
  }

  override fun setOnBeforeTextChange(callback: Callback<(TextInputEdit) -> String>?) {
    beforeChange = callback
  }

  override fun focus(): Boolean {
    val focused = editor.requestFocus()
    if (focused) {
      val keyboard = editor.context.getSystemService(InputMethodManager::class.java)
      keyboard.showSoftInput(editor, InputMethodManager.SHOW_IMPLICIT)
    }
    return focused
  }

  override fun blur(): Boolean {
    editor.clearFocus()
    val keyboard = editor.context.getSystemService(InputMethodManager::class.java)
    keyboard.hideSoftInputFromWindow(editor.windowToken, 0)
    return !editor.hasFocus()
  }

  /** Applies new keyboard options to a focused input, whose keyboard read the old ones when it connected. */
  private fun restartInput() {
    if (editor.hasFocus() == false) return
    val keyboard = editor.context.getSystemService(InputMethodManager::class.java)
    keyboard.restartInput(editor)
  }

  private fun resolvedSubmitBehavior(): TextInputSubmitBehavior =
    submitBehavior
      ?: if (multiline) TextInputSubmitBehavior.NEWLINE else TextInputSubmitBehavior.BLURANDSUBMIT

  private fun consumesReturn(): Boolean =
    multiline == false || resolvedSubmitBehavior() != TextInputSubmitBehavior.NEWLINE

  /** Submits for a Return press unless a multiline input inserts a line break. Returns whether Return was consumed. */
  private fun handleReturn(): Boolean {
    if (consumesReturn() == false) return false
    emitSubmit()
    if (resolvedSubmitBehavior() == TextInputSubmitBehavior.BLURANDSUBMIT && editor.hasFocus()) blur()
    return true
  }

  /**
   * Handles a keyboard action key. With no `enterKeyHint` or `submitBehavior`, Android labels the key Next
   * when a focusable view follows. Submit, then return false so the platform moves focus as it always did.
   */
  private fun handleImeAction(actionId: Int): Boolean {
    val navigates = actionId == EditorInfo.IME_ACTION_NEXT || actionId == EditorInfo.IME_ACTION_PREVIOUS
    if (navigates && enterKeyHint == null && submitBehavior == null) {
      emitSubmit()
      return false
    }
    return handleReturn()
  }

  private fun emitSubmit() {
    editor.finishComposition()
    val change = snapshot()
    val current = submitListeners.toList()
    for (listener in current) listener.callOnUI(change)
  }

  private fun snapshot() = TextInputChange(text, selectedTextRange, markedTextRange)

  private fun didChange() {
    val change = snapshot()
    val old = previous
    if (change == old) return
    previous = change
    val markedChanged = change.markedTextRange != old.markedTextRange
    if (change.text != old.text || markedChanged) {
      val current = textListeners.toList()
      for (listener in current) listener.callOnUI(change)
    }
    if (change.selectedTextRange != old.selectedTextRange || markedChanged) {
      val current = selectionListeners.toList()
      for (listener in current) listener.callOnUI(change)
    }
    if (change.text != old.text) contentSizeChanged()
    if (change.markedTextRange == null) {
      val pending = pendingText
      if (pending != null) setText(pending)
    }
  }

  private fun contentSizeChanged() {
    nativeState.invalidateLayout()
    val current = layoutListeners.toList()
    for (listener in current) listener.callOnUI()
  }

  override fun addOnTextChangedListener(
    listener: Callback<(TextInputChange) -> Unit>
  ): ListenerSubscription = subscribe(textListeners, listener)

  override fun addOnSelectionChangedListener(
    listener: Callback<(TextInputChange) -> Unit>
  ): ListenerSubscription = subscribe(selectionListeners, listener)

  override fun addOnSubmitEditingListener(
    listener: Callback<(TextInputChange) -> Unit>
  ): ListenerSubscription = subscribe(submitListeners, listener)

  override fun addOnLayoutInvalidatedListener(
    listener: Callback<() -> Unit>
  ): ListenerSubscription = subscribe(layoutListeners, listener)

  private fun <T : Function<*>> subscribe(
    listeners: MutableSet<Callback<T>>,
    listener: Callback<T>,
  ): ListenerSubscription {
    listeners.add(listener)
    val remove: Callback<() -> Unit> =
      Callback.native {
        listeners.remove(listener)
        Unit
      }
    return ListenerSubscription(remove)
  }

  companion object : HybridTextInputSpec.Companion {
    private fun imeAction(hint: TextInputEnterKeyHint?): Int =
      when (hint) {
        TextInputEnterKeyHint.DONE -> EditorInfo.IME_ACTION_DONE
        TextInputEnterKeyHint.GO -> EditorInfo.IME_ACTION_GO
        TextInputEnterKeyHint.NEXT -> EditorInfo.IME_ACTION_NEXT
        TextInputEnterKeyHint.PREVIOUS -> EditorInfo.IME_ACTION_PREVIOUS
        TextInputEnterKeyHint.SEARCH -> EditorInfo.IME_ACTION_SEARCH
        TextInputEnterKeyHint.SEND -> EditorInfo.IME_ACTION_SEND
        // A plain Enter key. UNSPECIFIED would let single-line fields swap it for Next or Done.
        TextInputEnterKeyHint.ENTER -> EditorInfo.IME_ACTION_NONE
        null -> EditorInfo.IME_ACTION_UNSPECIFIED
      }

    fun create(multiline: Boolean): HybridTextInput {
      val editor = NativeTextInputView(AndroidHost.context)
      editor.setHintTextColor(Color.GRAY)
      editor.textSize = 17f
      editor.includeFontPadding = false
      editor.minWidth = 0
      editor.minHeight = 0
      editor.inputType =
        if (multiline) InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_MULTI_LINE
        else InputType.TYPE_CLASS_TEXT
      editor.setSingleLine(multiline == false)
      editor.gravity =
        if (multiline) Gravity.TOP or Gravity.START else Gravity.CENTER_VERTICAL or Gravity.START
      val measure = textMeasure(editor)
      val state = ViewState(editor, measure)
      return HybridTextInput(editor, multiline, state)
    }
  }
}
