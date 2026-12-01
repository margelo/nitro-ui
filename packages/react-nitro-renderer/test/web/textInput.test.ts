import './dom'
import { afterEach, describe, expect, test } from 'bun:test'
import { TextInput } from '../../src/web/hybrids/TextInput'
import type { TextInputChange } from '../../src/specs/TextInput/TextInputChange'

let input: TextInput

afterEach(() => {
  input.element.remove()
})

function create(value: string, multiline = false): HTMLInputElement | HTMLTextAreaElement {
  input = new TextInput(multiline)
  document.body.append(input.element)
  const element = input.input
  element.value = value
  element.focus()
  element.setSelectionRange(value.length, value.length)
  return element
}

function beforeInput(element: Element, inputType: string, data: string | null): boolean {
  const event = new InputEvent('beforeinput', { inputType: inputType, data: data, bubbles: true, cancelable: true })
  return element.dispatchEvent(event)
}

describe('onBeforeTextChange', () => {
  test('lets accepted edits through to the browser', () => {
    const element = create('ab')
    const edits: string[] = []
    input.setOnBeforeTextChange((edit) => {
      edits.push(`${edit.text}->${edit.proposedText}`)
      return edit.proposedText
    })
    expect(beforeInput(element, 'insertText', 'c')).toBe(true)
    expect(edits).toEqual(['ab->abc'])
  })

  test('rejects edits by returning the current text', () => {
    const element = create('locked')
    const changes: TextInputChange[] = []
    input.addOnTextChangedListener((change) => changes.push(change))
    input.setOnBeforeTextChange((edit) => edit.text)
    expect(beforeInput(element, 'insertText', 'x')).toBe(false)
    expect(beforeInput(element, 'deleteContentBackward', null)).toBe(false)
    expect(element.value).toBe('locked')
    expect(changes).toEqual([])
  })

  test('transforms edits and reports the accepted text', () => {
    const element = create('AB')
    const changes: string[] = []
    input.addOnTextChangedListener((change) => changes.push(change.text))
    input.setOnBeforeTextChange((edit) => edit.proposedText.toUpperCase())
    expect(beforeInput(element, 'insertText', 'c')).toBe(false)
    expect(element.value).toBe('ABC')
    expect(changes).toEqual(['ABC'])
    expect(element.selectionStart).toBe(3)
  })

  test('computes deletions by grapheme', () => {
    const element = create('a👍🏽')
    const proposed: string[] = []
    input.setOnBeforeTextChange((edit) => {
      proposed.push(edit.proposedText)
      return edit.proposedText
    })
    beforeInput(element, 'deleteContentBackward', null)
    expect(proposed).toEqual(['a'])
  })

  test('rejects an edit when the callback throws', () => {
    const element = create('safe')
    const original = globalThis.reportError
    globalThis.reportError = () => {}
    input.setOnBeforeTextChange(() => {
      throw new Error('boom')
    })
    expect(beforeInput(element, 'insertText', 'x')).toBe(false)
    globalThis.reportError = original
    expect(element.value).toBe('safe')
  })

  test('evaluates composed text once composition ends', () => {
    const element = create('')
    const edits: string[] = []
    input.setOnBeforeTextChange((edit) => {
      edits.push(edit.proposedText)
      return edit.proposedText.replace('か', 'カ')
    })
    element.dispatchEvent(new CompositionEvent('compositionstart', { data: '' }))
    element.dispatchEvent(new CompositionEvent('compositionupdate', { data: 'か' }))
    element.value = 'か'
    element.setSelectionRange(1, 1)
    element.dispatchEvent(new InputEvent('input', { inputType: 'insertCompositionText', data: 'か', isComposing: true }))
    expect(input.markedTextRange).toEqual({ start: 0, end: 1 })
    input.setText('deferred')
    expect(element.value).toBe('か')
    element.dispatchEvent(new CompositionEvent('compositionend', { data: 'か' }))
    expect(edits).toEqual(['か'])
    expect(element.value).toBe('deferred')
    expect(input.markedTextRange).toBeUndefined()
  })
})

describe('composition ranges', () => {
  test('cover the whole composition when the IME moves the caret inside it', () => {
    const element = create('abXY')
    element.setSelectionRange(2, 4)
    element.dispatchEvent(new CompositionEvent('compositionstart', { data: '' }))
    element.value = 'abかな'
    element.setSelectionRange(3, 3)
    element.dispatchEvent(new InputEvent('input', { inputType: 'insertCompositionText', data: 'かな', isComposing: true }))
    expect(input.markedTextRange).toEqual({ start: 2, end: 4 })
    element.dispatchEvent(new CompositionEvent('compositionend', { data: 'かな' }))
    expect(input.markedTextRange).toBeUndefined()
  })

  test('cover a word an Android keyboard composes again from the caret', () => {
    const element = create('hello world')
    element.setSelectionRange(5, 5)
    element.dispatchEvent(new CompositionEvent('compositionstart', { data: '' }))
    element.dispatchEvent(new CompositionEvent('compositionupdate', { data: 'hellox' }))
    element.value = 'hellox world'
    element.setSelectionRange(6, 6)
    element.dispatchEvent(new InputEvent('input', { inputType: 'insertCompositionText', data: 'hellox', isComposing: true }))
    expect(input.markedTextRange).toEqual({ start: 0, end: 6 })
  })
})

describe('text input state', () => {
  test('setText keeps the selection inside the new text and emits nothing', () => {
    const element = create('hello world')
    const changes: TextInputChange[] = []
    input.addOnTextChangedListener((change) => changes.push(change))
    element.setSelectionRange(6, 11)
    input.setText('hi')
    expect(element.value).toBe('hi')
    expect(input.selectedTextRange).toEqual({ start: 2, end: 2 })
    expect(changes).toEqual([])
  })

  test('multiline inputs render as textareas and report focus', () => {
    const element = create('one\ntwo', true)
    expect(element.tagName).toBe('TEXTAREA')
    expect(input.multiline).toBe(true)
    expect(input.isFocused).toBe(true)
    expect(input.blur()).toBe(true)
    expect(input.selectedTextRange).toBeUndefined()
  })
})
