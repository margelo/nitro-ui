import type { ListenerSubscription } from '../../specs/ListenerSubscription'
import type { TextInput as TextInputSpec } from '../../specs/TextInput/TextInput.nitro'
import type { TextInputChange } from '../../specs/TextInput/TextInputChange'
import type { TextInputEdit } from '../../specs/TextInput/TextInputEdit'
import type { TextRange } from '../../specs/TextRange'
import { reportCallbackError } from '../gestures/GestureRecognizer'
import { WebView } from './WebView'

type InputElement = HTMLInputElement | HTMLTextAreaElement
type Listener = (change: TextInputChange) => void

const segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter() : undefined

function previousBoundary(text: string, index: number): number {
  if (index <= 0) return 0
  if (segmenter !== undefined) {
    let boundary = 0
    for (const segment of segmenter.segment(text.slice(0, index))) boundary = segment.index
    return boundary
  }
  const code = text.charCodeAt(index - 1)
  return code >= 0xdc00 && code <= 0xdfff && index >= 2 ? index - 2 : index - 1
}

function nextBoundary(text: string, index: number): number {
  if (index >= text.length) return text.length
  if (segmenter !== undefined) {
    const segment = segmenter.segment(text.slice(index))[Symbol.iterator]().next()
    return segment.done === true ? text.length : index + segment.value.segment.length
  }
  const code = text.charCodeAt(index)
  return code >= 0xd800 && code <= 0xdbff ? index + 2 : index + 1
}

function subscription(set: Set<Listener>, listener: Listener): ListenerSubscription {
  set.add(listener)
  return { remove: () => { set.delete(listener) } }
}

/** A DOM-backed {@linkcode TextInputSpec}. Rendered as an `<input>`, or a `<textarea>` when multiline. */
export class TextInput extends WebView implements TextInputSpec {
  readonly multiline: boolean
  #beforeTextChange: ((edit: TextInputEdit) => string) | undefined
  #textListeners = new Set<Listener>()
  #selectionListeners = new Set<Listener>()
  #composing = false
  #compositionText = ''
  /** The length of the text after the composition, which stays the same while composing. */
  #textAfterComposition = 0
  #compositionData = ''
  #marked: TextRange | undefined
  #deferredText: string | undefined
  #pending: string | undefined
  #lastSelection = ''
  #listening: InputElement | undefined

  constructor(multiline = false, element?: InputElement) {
    super()
    this.multiline = multiline
    if (element !== undefined) this.adopt(element)
  }

  override get hostTagName(): string {
    return this.multiline ? 'textarea' : 'input'
  }

  override get hostClassName(): string {
    return 'rn rn-input'
  }

  get input(): InputElement {
    const element = this.element
    if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) return element
    throw new TypeError('A web TextInput must be rendered as an input or textarea element.')
  }

  protected override transferState(previous: HTMLElement, element: HTMLElement): void {
    super.transferState(previous, element)
    if ((previous instanceof HTMLInputElement || previous instanceof HTMLTextAreaElement) &&
        (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement)) {
      if (previous.value !== '') element.value = previous.value
      if (previous.placeholder !== '') element.placeholder = previous.placeholder
    }
  }

  /** A field that ignores touches also leaves the tab order, so the keyboard cannot edit it either. */
  protected override interactionChanged(enabled: boolean): void {
    const element = this.element
    if (enabled) {
      element.removeAttribute('tabindex')
      element.removeAttribute('aria-disabled')
    } else {
      element.tabIndex = -1
      element.setAttribute('aria-disabled', 'true')
    }
  }

  protected override didAdopt(): void {
    super.didAdopt()
    const input = this.input
    if (this.#listening === input) return
    this.#listening = input
    const element: HTMLElement = input
    element.addEventListener('beforeinput', this.#onBeforeInput)
    element.addEventListener('input', this.#onInput)
    element.addEventListener('compositionstart', this.#onCompositionStart)
    element.addEventListener('compositionupdate', this.#onCompositionUpdate)
    element.addEventListener('compositionend', this.#onCompositionEnd)
    element.addEventListener('select', this.#onSelection)
    element.addEventListener('selectionchange', this.#onSelection)
    element.addEventListener('keyup', this.#onSelection)
    element.addEventListener('pointerup', this.#onSelection)
    element.addEventListener('focus', this.#onFocus)
    element.addEventListener('blur', this.#onBlur)
    if (document.activeElement === input) document.addEventListener('selectionchange', this.#onDocumentSelection)
  }

  get text(): string {
    return this.input.value
  }

  get selectedTextRange(): TextRange | undefined {
    const input = this.input
    if (document.activeElement !== input) return undefined
    const start = input.selectionStart
    const end = input.selectionEnd
    if (start === null || end === null) return undefined
    return { start: start, end: end }
  }

  get markedTextRange(): TextRange | undefined {
    return this.#marked === undefined ? undefined : { start: this.#marked.start, end: this.#marked.end }
  }

  get placeholder(): string | undefined {
    const value = this.input.placeholder
    return value === '' ? undefined : value
  }

  set placeholder(value: string | undefined) {
    this.input.placeholder = value ?? ''
  }

  get isFocused(): boolean {
    return document.activeElement === this.input
  }

  setText(text: string): void {
    if (this.#composing) {
      this.#deferredText = text
      return
    }
    const input = this.input
    if (input.value === text) return
    const focused = document.activeElement === input
    const start = input.selectionStart ?? text.length
    const end = input.selectionEnd ?? text.length
    input.value = text
    if (focused) input.setSelectionRange(Math.min(start, text.length), Math.min(end, text.length))
    this.#lastSelection = this.#selectionKey()
  }

  setOnBeforeTextChange(callback: ((edit: TextInputEdit) => string) | undefined): void {
    this.#beforeTextChange = callback
  }

  focus(): boolean {
    const input = this.input
    if (input.isConnected === false) return false
    input.focus()
    return document.activeElement === input
  }

  blur(): boolean {
    const input = this.input
    input.blur()
    return document.activeElement !== input
  }

  addOnTextChangedListener(listener: (change: TextInputChange) => void): ListenerSubscription {
    return subscription(this.#textListeners, listener)
  }

  addOnSelectionChangedListener(listener: (change: TextInputChange) => void): ListenerSubscription {
    return subscription(this.#selectionListeners, listener)
  }

  addOnLayoutInvalidatedListener(_listener: () => void): ListenerSubscription {
    return { remove: () => {} }
  }

  #change(): TextInputChange {
    return { text: this.input.value, selectedTextRange: this.selectedTextRange, markedTextRange: this.markedTextRange }
  }

  #emit(set: Set<Listener>): void {
    if (set.size === 0) return
    const change = this.#change()
    for (const listener of [...set]) {
      try {
        listener(change)
      } catch (error) {
        reportCallbackError(error)
      }
    }
  }

  #selectionKey(): string {
    const range = this.selectedTextRange
    const marked = this.#marked
    return `${range?.start ?? -1}:${range?.end ?? -1}:${marked?.start ?? -1}:${marked?.end ?? -1}`
  }

  #emitSelection(): void {
    const key = this.#selectionKey()
    if (key === this.#lastSelection) return
    this.#lastSelection = key
    this.#emit(this.#selectionListeners)
  }

  #decide(text: string, proposedText: string): string {
    const callback = this.#beforeTextChange
    if (callback === undefined) return proposedText
    try {
      return callback({ text: text, proposedText: proposedText })
    } catch (error) {
      reportCallbackError(error)
      return text
    }
  }

  #replace(value: string, caret: number): void {
    const input = this.input
    input.value = value
    const position = Math.max(0, Math.min(caret, value.length))
    input.setSelectionRange(position, position)
  }

  #onBeforeInput = (event: InputEvent): void => {
    if (this.#beforeTextChange === undefined || this.#composing || event.isComposing) return
    const input = this.input
    const text = input.value
    const start = input.selectionStart ?? text.length
    const end = input.selectionEnd ?? text.length
    let proposed: string | undefined
    let caret = start
    switch (event.inputType) {
      case 'insertText': {
        const data = event.data ?? ''
        proposed = text.slice(0, start) + data + text.slice(end)
        caret = start + data.length
        break
      }
      case 'insertLineBreak':
      case 'insertParagraph': {
        if (this.multiline === false) return
        proposed = `${text.slice(0, start)}\n${text.slice(end)}`
        caret = start + 1
        break
      }
      case 'insertFromPaste':
      case 'insertFromDrop': {
        const data = event.data ?? event.dataTransfer?.getData('text/plain')
        if (data == null || (this.multiline === false && /[\r\n]/.test(data))) break
        proposed = text.slice(0, start) + data + text.slice(end)
        caret = start + data.length
        break
      }
      case 'deleteContentBackward': {
        const from = start === end ? previousBoundary(text, start) : start
        proposed = text.slice(0, from) + text.slice(end)
        caret = from
        break
      }
      case 'deleteContentForward': {
        const to = start === end ? nextBoundary(text, end) : end
        proposed = text.slice(0, start) + text.slice(to)
        caret = start
        break
      }
      case 'deleteByCut': {
        proposed = text.slice(0, start) + text.slice(end)
        caret = start
        break
      }
      default:
        break
    }
    if (proposed === undefined || event.cancelable === false) {
      this.#pending = text
      return
    }
    if (proposed === text) return
    const result = this.#decide(text, proposed)
    if (result === proposed) return
    event.preventDefault()
    if (result === text) return
    this.#replace(result, caret + result.length - proposed.length)
    this.#emit(this.#textListeners)
    this.#emitSelection()
  }

  #onInput = (event: Event): void => {
    if (this.#composing) {
      const input = this.input
      const data = event instanceof InputEvent && event.data !== null ? event.data : this.#compositionData
      const end = Math.max(0, input.value.length - this.#textAfterComposition)
      this.#marked = { start: Math.max(0, end - data.length), end: end }
    }
    const pending = this.#pending
    this.#pending = undefined
    if (pending !== undefined && this.#composing === false && (event instanceof InputEvent === false || event.isComposing === false)) {
      const input = this.input
      const value = input.value
      const result = this.#decide(pending, value)
      if (result !== value) this.#replace(result, (input.selectionEnd ?? value.length) + result.length - value.length)
    }
    this.#emit(this.#textListeners)
    this.#emitSelection()
  }

  #onCompositionStart = (): void => {
    const input = this.input
    this.#composing = true
    this.#compositionText = input.value
    this.#compositionData = ''
    const start = input.selectionStart ?? input.value.length
    this.#textAfterComposition = input.value.length - (input.selectionEnd ?? start)
    this.#marked = { start: start, end: start }
  }

  #onCompositionUpdate = (event: CompositionEvent): void => {
    this.#compositionData = event.data
  }

  #onCompositionEnd = (): void => {
    this.#composing = false
    this.#marked = undefined
    const input = this.input
    const value = input.value
    const result = this.#decide(this.#compositionText, value)
    if (result !== value) {
      this.#replace(result, (input.selectionEnd ?? value.length) + result.length - value.length)
      this.#emit(this.#textListeners)
    }
    const deferred = this.#deferredText
    this.#deferredText = undefined
    if (deferred !== undefined) this.setText(deferred)
    this.#emitSelection()
  }

  #onSelection = (): void => {
    this.#emitSelection()
  }

  #onFocus = (): void => {
    document.addEventListener('selectionchange', this.#onDocumentSelection)
    this.#emitSelection()
  }

  #onBlur = (): void => {
    document.removeEventListener('selectionchange', this.#onDocumentSelection)
    this.#emitSelection()
  }

  #onDocumentSelection = (): void => {
    if (document.activeElement === this.#listening) this.#emitSelection()
  }
}
