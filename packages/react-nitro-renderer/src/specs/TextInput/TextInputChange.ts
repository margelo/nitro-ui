import type { TextInput } from './TextInput.nitro'

/** A native edit reported by {@linkcode TextInput.addOnTextChangedListener}. */
export interface TextInputChange {
  /** The entire current text, including any provisional input. */
  text: string
  /** Whether the keyboard is still composing text that the user has not confirmed. */
  isComposing: boolean
}
