import { iOS } from 'nitro-core'
import type { Application } from '../Application.nitro'
import type { ListenerSubscription } from '../ListenerSubscription'
import type { View } from '../View.nitro'
import type { TextInputChange } from './TextInputChange'
import type { TextInputEdit } from './TextInputEdit'

export * from '#nitro/TextInput'

/** An editable view created by {@linkcode Application.createTextInput}. */
@iOS({ language: 'swift', allowMultipleImplementations: true })
export declare class TextInput extends View {
  /** Whether this input accepts multiple lines. Fixed at construction. */
  readonly multiline: boolean
  /** The current text, including provisional keyboard input. */
  readonly text: string
  /** The text displayed while empty. Defaults to undefined. */
  placeholder?: string
  /** Whether this input is the first responder. */
  readonly isFocused: boolean

  /**
   * Replaces the text without emitting a native edit event. Equal values are ignored.
   * Preserves the selection within the new text's bounds and defers replacement
   * until keyboard composition finishes.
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
  /** Observes native edits. Remove the subscription when observation ends. */
  addOnTextChangedListener(listener: (change: TextInputChange) => void): ListenerSubscription
  /**
   * Requests a renderer layout pass when text or placeholder measurement changes.
   * Includes programmatic updates. Remove the subscription when observation ends.
   * @internal
   */
  addOnLayoutInvalidatedListener(listener: () => void): ListenerSubscription
}
