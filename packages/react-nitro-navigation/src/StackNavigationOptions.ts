import type { createStackNavigator } from './createStackNavigator'
import type { SharedElement } from './SharedElement'

/** Screen options accepted by {@link createStackNavigator}. */
export interface StackNavigationOptions {
  /** The native navigation bar title. Defaults to the route name. */
  title?: string
  /** The ID of the {@link SharedElement} on both screens for the transition into and out of this screen. Available on iOS 18+ and Android. */
  sharedElementId?: string
}
