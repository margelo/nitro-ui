import type { TextInput } from './TextInput.nitro'
import type { TextRange } from '../TextRange'

/**
 * A snapshot reported by {@linkcode TextInput.addOnTextChangedListener}
 * and {@linkcode TextInput.addOnSelectionChangedListener}.
 */
export interface TextInputChange {
  /** The entire current text, including any provisional input. */
  text: string
  /** The selected text or caret position. Undefined when there is no selection. */
  selectedTextRange?: TextRange
  /** Provisional keyboard text awaiting confirmation. Undefined when no composition is active. */
  markedTextRange?: TextRange
}
