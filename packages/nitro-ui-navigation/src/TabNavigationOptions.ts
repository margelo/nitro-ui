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
  /** Whether pressing the tab while it is selected scrolls the screen's `List` or `ScrollView` back to the top. Defaults to `true`. */
  scrollToTopOnTabPress?: boolean
  /** Whether the screen renders only when its tab is first opened. Defaults to `true`. */
  lazy?: boolean
}
