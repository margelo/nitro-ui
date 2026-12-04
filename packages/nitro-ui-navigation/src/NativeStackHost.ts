import { registerView, viewPropsSetters, type SharedViewProps } from 'nitro-ui-renderer'
import type { NavigationStack } from './specs/NavigationStack.nitro'

interface NativeStackHostProps extends SharedViewProps {
  stack: NavigationStack
}

declare module 'nitro-ui-renderer' {
  interface ViewDefinitionMap {
    NavigationStack: { view: NavigationStack; props: NativeStackHostProps }
  }
}

export const NativeStackHost = registerView('NavigationStack', (props) => props.stack, viewPropsSetters)
