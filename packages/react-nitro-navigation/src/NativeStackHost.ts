import { registerView, viewPropsSetters, type ColorValue, type ViewProps } from 'react-nitro-renderer'
import type { NavigationStack } from './specs/NavigationStack.nitro'

interface NativeStackHostProps extends ViewProps<ColorValue> {
  stack: NavigationStack
}

declare module 'react-nitro-renderer' {
  interface ViewDefinitionMap {
    NavigationStack: { view: NavigationStack; props: NativeStackHostProps }
  }
}

export const NativeStackHost = registerView('NavigationStack', (props) => props.stack, viewPropsSetters)
