import type { ColorValue } from 'nitro-ui-renderer'
import type { createStackNavigator } from './createStackNavigator'
import type { SharedElement } from './SharedElement'
import type { AndroidBackTransition } from './specs/AndroidBackTransition'
import type { BottomSheetBehaviorOptions, ModalPresentationStyle, ScreenPresentation, SheetPresentationControllerOptions } from './specs/NavigationScreen.nitro'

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
  /** `card` pushes the screen onto the stack. `modal` shows it as a sheet over the screens below: a page sheet on iOS and a bottom sheet on Android. Defaults to `card`. */
  presentation?: ScreenPresentation
  /** The ID of the {@link SharedElement} on both screens for the transition into and out of this screen. Available on iOS 18+ and Android. */
  sharedElementId?: string
  /**
   * How a `modal` screen is presented. Defaults to `automatic`.
   *
   * @platform iOS
   */
  modalPresentationStyle?: ModalPresentationStyle
  /**
   * The heights of a `pageSheet` or `formSheet`: the heights it can rest at, and the one it's at.
   *
   * @platform iOS
   */
  sheetPresentationController?: SheetPresentationControllerOptions
  /**
   * The heights and state of a `modal` screen's bottom sheet.
   *
   * @platform Android
   */
  bottomSheetBehavior?: BottomSheetBehaviorOptions
  /** Whether a `modal` sheet shows a grabber at its top edge. Defaults to hidden on iOS and shown on Android. */
  sheetGrabberVisible?: boolean
  /** The corner radius of a `modal` sheet's top corners. Defaults to the platform's own. */
  sheetCornerRadius?: number
  /** Whether scrolling up in a `modal` sheet makes the sheet taller before its content scrolls. Defaults to true. On Android, it only applies to a `ScrollView` with `isNestedScrollingEnabled`. */
  sheetExpandsWhenScrolledToEdge?: boolean
}
