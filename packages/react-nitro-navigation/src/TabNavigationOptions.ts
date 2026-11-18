import type { createBottomTabNavigator } from './createBottomTabNavigator'

/** Screen options accepted by {@link createBottomTabNavigator}. */
export interface TabNavigationOptions {
  /** The native tab bar title. Defaults to the route name. */
  title?: string
}
