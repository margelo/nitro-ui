import type { TextInput } from './TextInput.nitro'

/** A proposed edit passed to {@linkcode TextInput.setOnBeforeTextChange}. */
export interface TextInputEdit {
  /** The text before the edit, or before composition began. */
  text: string
  /** The full text that would result from accepting the edit. */
  proposedText: string
}
