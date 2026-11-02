import { iOS } from 'nitro-core'
import type { Application } from '../Application.nitro'
import type { ListenerSubscription } from '../ListenerSubscription'
import type { View } from '../View.nitro'
import type { TextInputChange } from './TextInputChange'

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
  /** Requests focus. Returns false when the input cannot become first responder. */
  focus(): boolean
  /** Ends editing. Returns whether the input is no longer first responder. */
  blur(): boolean
  /** Observes native edits. Remove the subscription when observation ends. */
  addOnTextChangedListener(listener: (change: TextInputChange) => void): ListenerSubscription
}
