import type { RefAttributes } from 'react'
import type { TextInput } from '../../specs/TextInput/TextInput.nitro'
import type { TextInputChange } from '../../specs/TextInput/TextInputChange'
import type { TextInputEdit } from '../../specs/TextInput/TextInputEdit'
import type { SharedViewProps } from '../View'
import type { ColorValue } from '../../ColorValue'
import type { FontAsset } from '../../types/FontAsset'

/** Props for the TextInput component. The ref exposes the native {@linkcode TextInput}. */
export type TextInputProps = Omit<SharedViewProps, 'children'> & RefAttributes<TextInput> & {
  /** Accepts newlines and scrolls vertically. Cannot change without a new React key. @default false */
  multiline?: boolean
  /** The text displayed while empty. */
  placeholder?: string
  /** Placeholder text color. Defaults to the system placeholder color. */
  placeholderColor?: ColorValue
  /** Text color. Defaults to opaque black. */
  color?: ColorValue
  /** Positive text size, in points. @default 17 */
  fontSize?: number
  /** Font face imported from a .ttf or .otf file. Omit to use the system font. */
  font?: FontAsset
  /** Reports native text or marked-text changes, including provisional keyboard input. */
  onTextChanged?: (change: TextInputChange) => void
  /** Reports native selection or marked-text changes, including changes without a text edit. */
  onSelectionChanged?: (change: TextInputChange) => void
  /** The initial text. Later changes are ignored. @default '' */
  defaultValue?: string
  /**
   * Returns the accepted text synchronously: proposedText accepts, text rejects,
   * and another string transforms. Omission accepts native edits.
   * Provisional composition is left untouched; the completed text is evaluated on confirmation.
   * Programmatic setText calls bypass this callback. Do not mutate the input inside it.
   */
  onBeforeTextChange?: (edit: TextInputEdit) => string
}
