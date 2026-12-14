import { Android, iOS } from 'nitro-core'
import type { Application } from '../Application.nitro'
import type { ListenerSubscription } from '../ListenerSubscription'
import type { View } from '../View.nitro'
import type { TextInputChange } from './TextInputChange'
import type { TextInputEdit } from './TextInputEdit'
import type { TextRange } from '../TextRange'

export * from '#nitro/TextInput'

/**
 * The action the Return key shows, named after HTML `enterkeyhint`.
 * iOS has no `previous` key and shows its default Return key instead.
 * Android multiline inputs with `newline` behavior keep the newline key, so they show the hint only when Return submits.
 */
export type TextInputEnterKeyHint = 'enter' | 'done' | 'go' | 'next' | 'previous' | 'search' | 'send'
/**
 * What pressing Return does. `submit` keeps focus, `blurAndSubmit` also ends editing,
 * and `newline` inserts a line break without submitting.
 */
export type TextInputSubmitBehavior = 'submit' | 'blurAndSubmit' | 'newline'

/** An editable view created by {@linkcode Application.createTextInput}. */
@Android({ language: 'kotlin', allowMultipleImplementations: true })
@iOS({ language: 'swift', allowMultipleImplementations: true })
export declare class TextInput extends View {
  /** Whether this input accepts multiple lines. Fixed at construction. */
  readonly multiline: boolean
  /** The current text, including provisional keyboard input. */
  readonly text: string
  /** The selected text or caret position. Undefined when there is no selection. */
  readonly selectedTextRange?: TextRange
  /** Provisional keyboard text awaiting confirmation. Undefined when no composition is active. */
  readonly markedTextRange?: TextRange
  /** The text displayed while empty. Defaults to undefined. */
  placeholder?: string
  /** The action the Return key shows. Undefined uses the platform default. */
  enterKeyHint?: TextInputEnterKeyHint
  /**
   * What pressing Return does. Undefined uses `blurAndSubmit` for single-line inputs and `newline` for multiline ones.
   * Single-line inputs cannot insert a line break and treat `newline` as `submit`.
   */
  submitBehavior?: TextInputSubmitBehavior
  /** Whether this input is the first responder. */
  readonly isFocused: boolean

  /**
   * Replaces the text without emitting a native edit event. Equal values are ignored.
   * Preserves the selection within the new text's bounds and defers replacement
   * until keyboard composition finishes.
   * Outside a React update the input lays itself out before the next draw, so
   * {@linkcode View.getFrame} still returns the previous frame right after this call.
   */
  setText(text: string): void
  /**
   * Replaces the edit decision callback. Undefined removes it and accepts native edits.
   * Return proposedText to accept, text to reject, or another string to transform.
   * Composition is evaluated when confirmed, leaving provisional text untouched.
   * Programmatic setText calls bypass this callback. Keep it synchronous and do not mutate the input inside it.
   * A thrown error rejects the edit and is reported through the UI error handler.
   */
  setOnBeforeTextChange(callback: ((edit: TextInputEdit) => string) | undefined): void
  /** Requests focus. Returns false when the input cannot become first responder. */
  focus(): boolean
  /** Ends editing. Returns whether the input is no longer first responder. */
  blur(): boolean
  /** Observes native text or marked-text changes. Remove the subscription when observation ends. */
  addOnTextChangedListener(listener: (change: TextInputChange) => void): ListenerSubscription
  /**
   * Observes Return presses that submit, as decided by {@linkcode TextInput.submitBehavior}.
   * A Return that only confirms keyboard composition does not submit. A word still being composed
   * when Return submits is committed first, so the reported text is final.
   * Remove the subscription when observation ends.
   */
  addOnSubmitEditingListener(listener: (change: TextInputChange) => void): ListenerSubscription
  /** Observes native selection or marked-text changes, including changes without a text edit. */
  addOnSelectionChangedListener(listener: (change: TextInputChange) => void): ListenerSubscription
  /**
   * Observes changes to the text or placeholder that can change the input's measured size.
   * Includes programmatic updates. The input lays itself out; the listener only reports the change.
   * Remove the subscription when observation ends.
   * @internal
   */
  addOnLayoutInvalidatedListener(listener: () => void): ListenerSubscription
}
