import { processColor, registerView, viewPropsSetters, type ColorValue, type SharedViewProps } from 'nitro-ui-renderer'
import type { NavigationScreen, TabBarImage } from './specs/NavigationScreen.nitro'

interface NativeScreenHostProps extends SharedViewProps {
  screen: NavigationScreen
  title: string
  headerShown: boolean
  headerTintColor: ColorValue | undefined
  sharedElementId: string | undefined
  tabBarImage: TabBarImage | undefined
  tabBarSFSymbol: string | undefined
  tabBarBadge: string | undefined
}

declare module 'nitro-ui-renderer' {
  interface ViewDefinitionMap {
    NavigationScreen: { view: NavigationScreen; props: NativeScreenHostProps }
  }
}

export const NativeScreenHost = registerView('NavigationScreen', (props) => props.screen, {
  ...viewPropsSetters,
  headerShown: (screen, shown) => { screen.headerShown = shown },
  title: (screen, title) => { screen.title = title },
  headerTintColor: (screen, color) => { screen.headerTintColor = color === undefined ? undefined : processColor(color) },
  sharedElementId: (screen, id) => { screen.sharedElementId = id },
  tabBarImage: (screen, image) => { screen.tabBarImage = image },
  tabBarSFSymbol: (screen, symbol) => { screen.tabBarSFSymbol = symbol },
  tabBarBadge: (screen, badge) => { screen.tabBarBadge = badge },
})
