import { layout, Listeners, MeasureMode, reportUIError } from 'nitro-ui-web'
import type { TextInput } from '../src/specs/TextInput/TextInput.nitro'
import type { TextInputChange } from '../src/specs/TextInput/TextInputChange'
import type { TextInputEdit } from '../src/specs/TextInput/TextInputEdit'
import type { TextRange } from '../src/specs/TextRange'
import type { View } from '../src/specs/View.nitro'
import { ceilToPixel, systemFontFamily } from './dom'
import { measureText, type TextStyle } from './text'
import { WebView } from './View'

const inputStyle: TextStyle = { font: `400 17px ${systemFontFamily}`, lines: 0, ellipsis: false }

function sameRange(first: TextRange | undefined, second: TextRange | undefined) {
  return first?.start === second?.start && first?.end === second?.end
}

export class WebTextInput extends WebView implements TextInput {
  readonly multiline: boolean
  readonly #input: HTMLInputElement | HTMLTextAreaElement
  readonly #textListeners = new Listeners<[TextInputChange]>()
  readonly #selectionListeners = new Listeners<[TextInputChange]>()
  readonly #layoutListeners = new Listeners<[]>()
  #beforeTextChange: ((edit: TextInputEdit) => string) | undefined
  #placeholder: string | undefined
  #pendingText: string | undefined
  #composition: { text: string; start: number; length: number } | undefined
  #lastChange: TextInputChange

  constructor(multiline: boolean) {
    super({ measured: true })
    this.multiline = multiline
    let input: HTMLInputElement | HTMLTextAreaElement
    if (multiline) {
      input = document.createElement('textarea')
      input.rows = 1
    } else {
      input = document.createElement('input')
      input.type = 'text'
    }
    input.className = 'nitro-input'
    input.style.font = inputStyle.font
    this.#input = input
    this.element.append(input)
    this.#lastChange = this.#change()
    input.addEventListener('input', this.#onInput)
    input.addEventListener('compositionstart', this.#onCompositionStart)
    input.addEventListener('compositionupdate', this.#onCompositionUpdate)
    input.addEventListener('compositionend', this.#onCompositionEnd)
    input.addEventListener('focus', this.#onFocus)
    input.addEventListener('blur', this.#onBlur)
    input.addEventListener('select', this.#didChange)
  }

  protected override acceptChild(_child: View): never {
    throw new Error('WebTextInput does not support children!')
  }

  get text() {
    return this.#input.value
  }

  get selectedTextRange(): TextRange | undefined {
    const start = this.#input.selectionStart
    const end = this.#input.selectionEnd
    if (start === null || end === null || document.activeElement !== this.#input) return undefined
    return { start: start, end: end }
  }

  get markedTextRange(): TextRange | undefined {
    const composition = this.#composition
    if (composition === undefined) return undefined
    return { start: composition.start, end: composition.start + composition.length }
  }

  get placeholder() {
    return this.#placeholder
  }

  set placeholder(value: string | undefined) {
    if (value === this.#placeholder) return
    this.#placeholder = value
    this.#input.placeholder = value ?? ''
    this.#invalidateLayout()
  }

  get isFocused() {
    return document.activeElement === this.#input
  }

  setText(text: string) {
    if (this.text === text) {
      this.#pendingText = undefined
      return
    }
    if (this.#composition !== undefined) {
      this.#pendingText = text
      return
    }
    this.#pendingText = undefined
    this.#replaceText(text)
    this.#lastChange = this.#change()
    this.#invalidateLayout()
  }

  setOnBeforeTextChange(callback: ((edit: TextInputEdit) => string) | undefined) {
    this.#beforeTextChange = callback
  }

  focus() {
    this.#input.focus({ preventScroll: true })
    return this.isFocused
  }

  blur() {
    this.#input.blur()
    return this.isFocused === false
  }

  addOnTextChangedListener(listener: (change: TextInputChange) => void) {
    return this.#textListeners.add(listener)
  }

  addOnSelectionChangedListener(listener: (change: TextInputChange) => void) {
    return this.#selectionListeners.add(listener)
  }

  addOnLayoutInvalidatedListener(listener: () => void) {
    return this.#layoutListeners.add(listener)
  }

  override setFrame(frame: { x: number; y: number; width: number; height: number }) {
    const insets = layout.insets(this.layoutNode)
    this.#input.style.padding = `${insets.top}px ${insets.right}px ${insets.bottom}px ${insets.left}px`
    super.setFrame(frame)
  }

  measure(width: number, widthMode: number, height: number, heightMode: number) {
    const content = this.text === '' ? this.#placeholder ?? '' : this.text
    // A field is at least one line tall, even when empty.
    const sample = content === '' ? ' ' : content
    let measured: { width: number; height: number }
    if (this.multiline) {
      measured = measureText(sample.endsWith('\n') ? `${sample} ` : sample, inputStyle, width, widthMode, height, heightMode)
    } else {
      const singleLine = sample.replace(/\n/g, ' ')
      measured = measureText(singleLine, inputStyle, Number.NaN, MeasureMode.Undefined, height, heightMode)
      if (widthMode === MeasureMode.Exactly) {
        measured.width = width
      } else if (widthMode === MeasureMode.AtMost) {
        measured.width = Math.min(measured.width, width)
      }
    }
    if (content === '' && widthMode !== MeasureMode.Exactly) measured.width = 0
    return { width: ceilToPixel(measured.width), height: ceilToPixel(measured.height) }
  }

  override dispose() {
    this.#textListeners.clear()
    this.#selectionListeners.clear()
    this.#layoutListeners.clear()
    this.#beforeTextChange = undefined
  }

  #replaceText(text: string, caret?: number) {
    const input = this.#input
    const focused = this.isFocused
    const start = caret ?? input.selectionStart ?? text.length
    const end = caret ?? input.selectionEnd ?? text.length
    input.value = text
    if (focused) input.setSelectionRange(Math.min(start, text.length), Math.min(end, text.length))
  }

  #acceptedText(text: string, proposedText: string) {
    const callback = this.#beforeTextChange
    if (callback === undefined) return proposedText
    try {
      return callback({ text: text, proposedText: proposedText })
    } catch (error) {
      reportUIError(error)
      return text
    }
  }

  #onInput = (event: Event) => {
    if (event instanceof InputEvent && event.isComposing) {
      this.#didChange()
      return
    }
    const previous = this.#lastChange
    const proposedText = this.text
    if (this.#composition === undefined && proposedText !== previous.text) {
      const accepted = this.#acceptedText(previous.text, proposedText)
      if (accepted === previous.text) {
        const caret = previous.selectedTextRange
        this.#replaceText(accepted, caret?.start)
      } else if (accepted !== proposedText) {
        const caret = (this.#input.selectionEnd ?? proposedText.length) + accepted.length - proposedText.length
        this.#replaceText(accepted, Math.max(0, caret))
      }
    }
    this.#didChange()
  }

  #onCompositionStart = () => {
    const start = this.#input.selectionStart ?? this.text.length
    this.#composition = { text: this.#lastChange.text, start: start, length: 0 }
  }

  #onCompositionUpdate = (event: Event) => {
    const composition = this.#composition
    if (composition === undefined || (event instanceof CompositionEvent) === false) return
    composition.length = event.data.length
  }

  #onCompositionEnd = () => {
    const composition = this.#composition
    this.#composition = undefined
    if (composition !== undefined) {
      const proposedText = this.text
      if (proposedText !== composition.text) {
        const accepted = this.#acceptedText(composition.text, proposedText)
        if (accepted !== proposedText) this.#replaceText(accepted)
      }
    }
    this.#didChange()
    const pending = this.#pendingText
    if (pending !== undefined) this.setText(pending)
  }

  #onFocus = () => {
    document.addEventListener('selectionchange', this.#didChange)
    this.#didChange()
  }

  #onBlur = () => {
    document.removeEventListener('selectionchange', this.#didChange)
    this.#didChange()
  }

  #change(): TextInputChange {
    return { text: this.text, selectedTextRange: this.selectedTextRange, markedTextRange: this.markedTextRange }
  }

  #didChange = () => {
    const change = this.#change()
    const previous = this.#lastChange
    const textChanged = change.text !== previous.text
    const markedChanged = sameRange(change.markedTextRange, previous.markedTextRange) === false
    const selectionChanged = sameRange(change.selectedTextRange, previous.selectedTextRange) === false
    if (textChanged === false && markedChanged === false && selectionChanged === false) return
    this.#lastChange = change
    if (textChanged || markedChanged) this.#textListeners.emit(change)
    if (selectionChanged || markedChanged) this.#selectionListeners.emit(change)
    if (textChanged) this.#invalidateLayout()
  }

  #invalidateLayout() {
    layout.markDirty(this.layoutNode)
    this.#layoutListeners.emit()
  }
}
