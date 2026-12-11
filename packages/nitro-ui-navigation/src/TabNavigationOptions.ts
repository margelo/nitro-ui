import type { ColorValue } from 'nitro-ui-renderer'
import type { SFSymbol } from 'sf-symbols-typescript'
import type { createBottomTabNavigator } from './createBottomTabNavigator'
import type { TabBarImage } from './specs/NavigationScreen.nitro'

/** An SF Symbol shown in the native tab bar. iOS only. */
export interface TabBarSymbol {
  /** The SF Symbol's name. */
  sfSymbol: SFSymbol
}

/**
 * A native tab bar icon: an image, or an SF Symbol on iOS.
 * Use `Platform.select` from `nitro-ui-core` to pass a different icon on each platform.
 */
export type TabBarIcon = TabBarImage | TabBarSymbol

/** Screen options accepted by {@link createBottomTabNavigator}. */
export interface TabNavigationOptions {
  /** The native tab bar title. Defaults to the route name. */
  title?: string
  /** The native tab bar icon. */
  tabBarIcon?: TabBarIcon
  /** Text shown in a badge on the native tab bar icon. */
  tabBarBadge?: number | string
  /** Whether the screen renders only when its tab is first opened. Defaults to `true`. */
  lazy?: boolean
}

/** Appearance shared by every item in a bottom tab navigator. */
export interface TabBarOptions {
  /** Selected icon and label color. Defaults to the platform tint. */
  tabBarActiveTintColor?: ColorValue
  /** Unselected icon and label color. Defaults to the platform color. */
  tabBarInactiveTintColor?: ColorValue
  /** The native tab bar background color. */
  tabBarBackgroundColor?: ColorValue
  /** The selected item's indicator color. Android only. */
  tabBarActiveIndicatorColor?: ColorValue
}
