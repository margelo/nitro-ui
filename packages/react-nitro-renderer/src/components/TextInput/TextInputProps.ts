import type { RefAttributes } from 'react'
import type { TextInput } from '../../specs/TextInput/TextInput.nitro'
import type { TextInputChange } from '../../specs/TextInput/TextInputChange'
import type { ViewProps } from '../View'

/** Props for the TextInput component. The ref exposes the native {@linkcode TextInput}. */
export type TextInputProps = Omit<ViewProps, 'children'> & RefAttributes<TextInput> & {
  /** Accepts newlines and scrolls vertically. Cannot change without a new React key. @default false */
  multiline?: boolean
  /** The text displayed while empty. */
  placeholder?: string
  /** Reports native edits, including provisional keyboard input. */
  onTextChanged?: (change: TextInputChange) => void
  /** The initial text. Later changes are ignored. @default '' */
  defaultValue?: string
}
