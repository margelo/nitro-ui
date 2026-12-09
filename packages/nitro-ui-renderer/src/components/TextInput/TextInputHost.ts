import { Application } from '../../hybrids'
import { registerView } from '../../ViewRegistry'
import { viewPropsSetters } from '../../ViewPropSetters'
import type { SharedViewProps } from '../View'
import { KeyboardType } from '../../specs/TextInput/TextInput.nitro'

/** Construction and view props for the internal TextInput host. */
export type TextInputHostProps = Omit<SharedViewProps, 'children'> & {
  /** The backing view choice, applied at construction. */
  multiline: boolean
  /** The initial text, applied at construction. */
  initialText: string
  /** The text displayed while empty. */
  placeholder?: string
  /** The keyboard shown while editing. */
  keyboardType?: KeyboardType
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
  keyboardType(input, value) {
    input.keyboardType = value ?? KeyboardType.Default
  },
})
