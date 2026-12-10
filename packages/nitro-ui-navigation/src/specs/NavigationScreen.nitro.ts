import { Android, iOS } from 'nitro-core'
import type { Image, ImageLoader, View, ViewController } from 'nitro-ui-renderer/hybrids'
import type { AndroidBackTransition } from './AndroidBackTransition'
import type { StackTransitionInterpolator } from './StackTransition'

export * from '#nitro/NavigationScreen'

/** An image shown in the native tab bar. */
export type TabBarImage = Image | ImageLoader

/** How a stack shows a screen: pushed onto it, or presented as a sheet over the screens below. */
export type ScreenPresentation = 'card' | 'modal'

/** A React host view whose native placement is managed by the stack controller. */
@Android({
  language: 'kotlin',
  implementation: { className: 'HybridNavigationScreen' },
})
@iOS({
  language: 'swift',
  implementation: { className: 'HybridNavigationScreen' },
})
export declare class NavigationScreen extends View {
  public constructor()
  /** The controller hosting this screen's children. */
  readonly viewController: ViewController
  /** Whether the stack shows its navigation bar for this screen. */
  headerShown: boolean
  /** Enables the UIKit content pop gesture on iOS 26 and later. */
  fullScreenSwipe: boolean
  /** How the stack shows this screen. */
  presentation: ScreenPresentation
  /** Called instead of the default stack action when Android delivers system Back to this screen. */
  onAndroidBackPress?: () => void
  /** Computes the Android predictive back transition for this screen. */
  androidBackTransition?: AndroidBackTransition
  /** Uses the platform transition for ordinary stack pushes and pops. */
  useSystemStackTransition: boolean
  /** Computes the ordinary stack transition frames. */
  stackTransitionInterpolator?: StackTransitionInterpolator
  /** The native navigation bar title. */
  title: string | undefined
  /** The color of the navigation bar title and back button as an unsigned 32-bit 0xRRGGBBAA sRGB number. Defaults to the system color. */
  headerTintColor: number | undefined
  /** Identifies the view pair used when entering and leaving this screen. */
  sharedElementId: string | undefined
  /** The native tab bar image. */
  tabBarImage: TabBarImage | undefined
  /** The SF Symbol shown in the native tab bar on iOS, in place of {@linkcode tabBarImage}. */
  tabBarSFSymbol: string | undefined
  /** Text shown in a badge on the native tab bar icon. */
  tabBarBadge: string | undefined
  /** Heights a modal sheet can rest at, as fractions of the screen height, from lowest to highest. Android allows at most 3. */
  sheetAllowedDetents: number[] | undefined
  /** The height a modal sheet opens at: an index into {@linkcode sheetAllowedDetents}, or -1 for the highest. */
  sheetInitialDetentIndex: number | undefined
  /** Whether a modal sheet shows a grabber at its top edge. */
  sheetGrabberVisible: boolean | undefined
  /** The corner radius of a modal sheet's top corners. */
  sheetCornerRadius: number | undefined
}
