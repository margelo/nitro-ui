import { registerView, viewPropsSetters, type ColorValue, type ViewProps } from 'react-nitro-renderer'
import type { NavigationScreen, TabBarImage } from './specs/NavigationScreen.nitro'

interface NativeScreenHostProps extends ViewProps<ColorValue> {
  screen: NavigationScreen
  title: string
  headerShown: boolean
  sharedElementId: string | undefined
  tabBarImage: TabBarImage | undefined
  tabBarSFSymbol: string | undefined
  tabBarBadge: string | undefined
}

declare module 'react-nitro-renderer' {
  interface ViewDefinitionMap {
    NavigationScreen: { view: NavigationScreen; props: NativeScreenHostProps }
  }
}

export const NativeScreenHost = registerView('NavigationScreen', (props) => props.screen, {
  ...viewPropsSetters,
  headerShown: (screen, shown) => { screen.headerShown = shown },
  title: (screen, title) => { screen.title = title },
  sharedElementId: (screen, id) => { screen.sharedElementId = id },
  tabBarImage: (screen, image) => { screen.tabBarImage = image },
  tabBarSFSymbol: (screen, symbol) => { screen.tabBarSFSymbol = symbol },
  tabBarBadge: (screen, badge) => { screen.tabBarBadge = badge },
})
