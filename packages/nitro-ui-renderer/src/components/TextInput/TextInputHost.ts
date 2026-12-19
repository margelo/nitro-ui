import { Application } from '../../hybrids'
import { registerView } from '../../ViewRegistry'
import { viewPropsSetters } from '../../ViewPropSetters'
import { processColor, type ColorValue } from '../../ColorValue'
import type { SharedViewProps } from '../View'

/** Construction and view props for the internal TextInput host. */
export type TextInputHostProps = Omit<SharedViewProps, 'children'> & {
  /** The backing view choice, applied at construction. */
  multiline: boolean
  /** The initial text, applied at construction. */
  initialText: string
  /** The text displayed while empty. */
  placeholder?: string
  /** Placeholder text color. Defaults to the system placeholder color. */
  placeholderColor?: ColorValue
  /** Text color. Defaults to opaque black. */
  color?: ColorValue
  /** Positive text size, in points. @default 17 */
  fontSize?: number
  /** Font face imported from a .ttf or .otf file. Omit to use the system font. */
  font?: string
}

/** Internal host for the React TextInput component. */
export const TextInputHost = registerView('TextInput', (props) => {
  const input = Application.createTextInput(props.multiline)
  input.setText(props.initialText)
  return input
}, {
  ...viewPropsSetters,
  placeholder(input, value) {
    input.placeholder = value
  },
  placeholderColor(input, value) {
    input.placeholderColor = value === undefined ? undefined : processColor(value)
  },
  color(input, value) {
    input.color = value === undefined ? 0x000000ff : processColor(value)
  },
  fontSize(input, value) {
    input.fontSize = value ?? 17
  },
  font(input, value) {
    input.font = value
  },
})
