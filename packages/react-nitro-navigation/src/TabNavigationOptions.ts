import type { SFSymbol } from 'sf-symbols-typescript'
import type { createBottomTabNavigator } from './createBottomTabNavigator'
import type { TabBarImage } from './specs/NavigationScreen.nitro'

/** A native tab bar icon. */
export interface TabBarIcon {
  /** The SF Symbol shown on iOS in place of {@linkcode image}. */
  sfSymbol?: SFSymbol
  /** The image shown on Android, and on iOS without an {@linkcode sfSymbol}. */
  image: TabBarImage
}

/** Screen options accepted by {@link createBottomTabNavigator}. */
export interface TabNavigationOptions {
  /** The native tab bar title. Defaults to the route name. */
  title?: string
  /** The native tab bar icon. */
  tabBarIcon?: TabBarIcon
}
