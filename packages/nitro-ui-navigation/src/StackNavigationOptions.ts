import type { ColorValue } from 'nitro-ui-renderer'
import type { createStackNavigator } from './createStackNavigator'
import type { SharedElement } from './SharedElement'
import type { ScreenPresentation } from './specs/NavigationScreen.nitro'

/** Screen options accepted by {@link createStackNavigator}. */
export interface StackNavigationOptions {
  /** Whether to show this screen’s native navigation bar. Defaults to true. */
  headerShown?: boolean
  /** Handles Android system Back while this screen is focused, including the first screen in a stack. */
  onAndroidBackPress?: () => void
  /** The native navigation bar title. Defaults to the route name. */
  title?: string
  /** The color of the native navigation bar title and back button. Defaults to the system color, which follows light and dark mode. */
  headerTintColor?: ColorValue
  /** `card` pushes the screen onto the stack. `modal` shows it as a sheet over the screens below: a page sheet on iOS and a bottom sheet on Android. Defaults to `card`. */
  presentation?: ScreenPresentation
  /** The ID of the {@link SharedElement} on both screens for the transition into and out of this screen. Available on iOS 18+ and Android. */
  sharedElementId?: string
}
