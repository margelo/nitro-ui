import { registerView, viewPropsSetters, type ViewProps } from 'react-nitro-renderer'
import type { NavigationScreen } from './specs/NavigationScreen.nitro'

interface NativeScreenHostProps extends ViewProps<number> {
  screen: NavigationScreen
  title: string
  sharedElementId: string | undefined
}

declare module 'react-nitro-renderer' {
  interface ViewDefinitionMap {
    NavigationScreen: { view: NavigationScreen; props: NativeScreenHostProps }
  }
}

export const NativeScreenHost = registerView('NavigationScreen', (props) => props.screen, {
  ...viewPropsSetters,
  title: (screen, title) => { screen.title = title },
  sharedElementId: (screen, id) => { screen.sharedElementId = id },
})
