import type { ColorValue } from 'nitro-ui-renderer'
import type { createStackNavigator } from './createStackNavigator'
import type { HeaderItem, HeaderSearchBarOptions } from './HeaderOptions'
import type { SharedElement } from './SharedElement'
import type { AndroidBackTransition } from './specs/AndroidBackTransition'
import type { ScreenPresentation } from './specs/NavigationScreen.nitro'

/** Screen options accepted by {@link createStackNavigator}. */
export interface StackNavigationOptions {
  /** Whether to show this screen’s native navigation bar. Defaults to true. */
  headerShown?: boolean
  /** Handles Android system Back while this screen is focused, including the first screen in a stack. */
  onAndroidBackPress?: () => void
  /** Interpolates the predictive back transition for a screen on Android 14+. */
  androidBackTransition?: AndroidBackTransition
  /** The native navigation bar title. Defaults to the route name. */
  title?: string
  /** The color of the native navigation bar title and back button. Defaults to the system color, which follows light and dark mode. */
  headerTintColor?: ColorValue
  /** Buttons and menus at the leading edge of the native navigation bar, in reading order. Android shows them as actions before `headerRightItems`, since Material top app bars keep actions at the trailing edge. */
  headerLeftItems?: HeaderItem[]
  /** Buttons and menus at the trailing edge of the native navigation bar, in reading order. */
  headerRightItems?: HeaderItem[]
  /** Shows a large title that collapses into the navigation bar as the content scrolls. iOS only. Defaults to false. */
  headerLargeTitle?: boolean
  /** Draws the navigation bar over the screen's content without a background, such as over a cover image. Defaults to false. */
  headerTransparent?: boolean
  /** Adds a native search field to the navigation bar: a search controller on iOS and a collapsible search action on Android. */
  headerSearchBarOptions?: HeaderSearchBarOptions
  /** `card` pushes the screen onto the stack. `modal` shows it as a sheet over the screens below: a page sheet on iOS and a bottom sheet on Android. Defaults to `card`. */
  presentation?: ScreenPresentation
  /** The ID of the {@link SharedElement} on both screens for the transition into and out of this screen. Available on iOS 18+ and Android. */
  sharedElementId?: string
  /** Heights a `modal` sheet can rest at, as fractions of the screen height above 0 and at most 1, from lowest to highest. Android allows at most 3. Unset or empty, it defaults to full height on iOS, and half then full height on Android. */
  sheetAllowedDetents?: number[]
  /** The height a `modal` sheet opens at: an index into `sheetAllowedDetents`, or `'last'` for the highest. Defaults to the lowest height. */
  sheetInitialDetentIndex?: number | 'last'
  /** Whether a `modal` sheet shows a grabber at its top edge. Defaults to hidden on iOS and shown on Android. */
  sheetGrabberVisible?: boolean
  /** The corner radius of a `modal` sheet's top corners. Defaults to the platform's own. */
  sheetCornerRadius?: number
}
