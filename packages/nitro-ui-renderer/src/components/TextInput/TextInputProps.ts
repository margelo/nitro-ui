import type { RefAttributes } from 'react'
import type { TextInput, TextInputEnterKeyHint, TextInputSubmitBehavior } from '../../specs/TextInput/TextInput.nitro'
import type { TextInputChange } from '../../specs/TextInput/TextInputChange'
import type { TextInputEdit } from '../../specs/TextInput/TextInputEdit'
import type { SharedViewProps } from '../View'

/** Props for the TextInput component. The ref exposes the native {@linkcode TextInput}. */
export type TextInputProps = Omit<SharedViewProps, 'children'> & RefAttributes<TextInput> & {
  /** Accepts newlines and scrolls vertically. Cannot change without a new React key. @default false */
  multiline?: boolean
  /** The text displayed while empty. */
  placeholder?: string
  /** Reports native text or marked-text changes, including provisional keyboard input. */
  onTextChanged?: (change: TextInputChange) => void
  /** Reports native selection or marked-text changes, including changes without a text edit. */
  onSelectionChanged?: (change: TextInputChange) => void
  /**
   * The action the Return key shows. Undefined uses the platform default.
   * Android multiline inputs with `newline` behavior keep the newline key, so they show the hint only when Return submits.
   */
  enterKeyHint?: TextInputEnterKeyHint
  /**
   * What pressing Return does: `submit` keeps focus, `blurAndSubmit` also ends editing,
   * and `newline` inserts a line break without submitting.
   * Single-line inputs cannot insert a line break and treat `newline` as `submit`.
   * @default 'blurAndSubmit' for single-line inputs, 'newline' for multiline ones
   */
  submitBehavior?: TextInputSubmitBehavior
  /**
   * Reports a Return press that submits, with the text at that moment. See {@linkcode submitBehavior}.
   * A Return that only confirms keyboard composition does not submit. A word still being composed
   * when Return submits is committed first, so the reported text is final.
   */
  onSubmitEditing?: (change: TextInputChange) => void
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
