import { Android, iOS } from 'nitro-core'
import type { ListenerSubscription } from 'nitro-ui-renderer'
import type { Image, ImageLoader, View, ViewController } from 'nitro-ui-renderer/hybrids'
import type { AndroidBackTransition } from './AndroidBackTransition'

export * from '#nitro/NavigationScreen'

/** An image shown in the native tab bar. */
export type TabBarImage = Image | ImageLoader

/** How a stack shows a screen: pushed onto it, or presented as a sheet over the screens below. */
export type ScreenPresentation = 'card' | 'modal'

/**
 * How a `modal` screen is presented.
 *
 * @platform iOS
 */
export type ModalPresentationStyle = 'automatic' | 'pageSheet' | 'formSheet' | 'fullScreen' | 'overFullScreen'

/**
 * The values passed to a {@linkcode CustomSheetDetent}'s resolver.
 *
 * @platform iOS
 */
export type SheetDetentResolutionContext = {
  /** The tallest the sheet can be, in points. */
  maximumDetentValue: number
}

/**
 * A sheet height returned by a function.
 *
 * @platform iOS
 */
export type CustomSheetDetent = {
  /** Names the height for {@linkcode SheetPresentationControllerOptions.selectedDetentIdentifier}. Unset, iOS makes up a random name. */
  identifier?: string
  /** Returns the height in points, or `undefined` to turn the height off. iOS calls it whenever the sheet's layout changes. */
  resolver: (context: SheetDetentResolutionContext) => number | undefined
}

/**
 * The system's own sheet heights.
 *
 * @platform iOS
 */
export type SystemSheetDetent = 'medium' | 'large'

/**
 * A height a sheet can rest at.
 *
 * @platform iOS
 */
export type SheetDetent = SystemSheetDetent | CustomSheetDetent

/**
 * A sheet's heights.
 *
 * @platform iOS
 */
export type SheetPresentationControllerOptions = {
  /** The heights the sheet can rest at. Defaults to `large`. */
  detents?: SheetDetent[]
  /** The height the sheet is at: `medium`, `large` or a custom height's identifier. Defaults to the smallest. */
  selectedDetentIdentifier?: string
  /** The largest height that doesn't dim the screen below: `medium`, `large` or a custom height's identifier. At or below it, the screen below responds to touches. Defaults to dimming at every height. */
  largestUndimmedDetentIdentifier?: string
}

/**
 * The position a bottom sheet is in.
 *
 * @platform Android
 */
export type BottomSheetState = 'collapsed' | 'halfExpanded' | 'expanded'

/**
 * A bottom sheet's heights and state.
 *
 * @platform Android
 */
export type BottomSheetBehaviorOptions = {
  /** The height when collapsed, in dp. Defaults to Material's. */
  peekHeight?: number
  /** The half-expanded height as a fraction of the screen. Only used when `fitToContents` is false. Defaults to 0.5. */
  halfExpandedRatio?: number
  /** The gap above the expanded sheet, in dp. Only used when `fitToContents` is false. Defaults to 0. */
  expandedOffset?: number
  /** Whether the expanded sheet is as tall as its content, which also turns off the half-expanded state. Defaults to true. */
  fitToContents?: boolean
  /** Whether the sheet skips the collapsed state when dragged down. Defaults to false. */
  skipCollapsed?: boolean
  /** The state the sheet is in. Defaults to Material's. */
  state?: BottomSheetState
}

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
  /** How the stack shows this screen. */
  presentation: ScreenPresentation
  /** Called instead of the default stack action when Android delivers system Back to this screen. */
  onAndroidBackPress?: () => void
  /** Computes the Android predictive back transition for this screen. */
  androidBackTransition?: AndroidBackTransition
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
  /**
   * How a `modal` screen is presented. Defaults to `automatic`.
   *
   * @platform iOS
   */
  modalPresentationStyle: ModalPresentationStyle | undefined
  /**
   * The heights of a `pageSheet` or `formSheet`.
   *
   * @platform iOS
   */
  sheetPresentationController: SheetPresentationControllerOptions | undefined
  /**
   * The heights and state of a `modal` screen's bottom sheet.
   *
   * @platform Android
   */
  bottomSheetBehavior: BottomSheetBehaviorOptions | undefined
  /** Whether a modal sheet shows a grabber at its top edge. */
  sheetGrabberVisible: boolean | undefined
  /** The corner radius of a modal sheet's top corners. */
  sheetCornerRadius: number | undefined
  /** Whether scrolling up in a modal sheet makes the sheet taller before its content scrolls. */
  sheetExpandsWhenScrolledToEdge: boolean | undefined
  /**
   * Calls `listener` with the new selected detent identifier after the user drags the sheet to another height, not when code changes it.
   *
   * @platform iOS
   */
  addOnSelectedDetentIdentifierChangedListener(listener: (selectedDetentIdentifier: string | undefined) => void): ListenerSubscription
  /**
   * Calls `listener` when the bottom sheet comes to rest in a new state, after the user drags it or code sets it.
   *
   * @platform Android
   */
  addOnBottomSheetStateChangedListener(listener: (state: BottomSheetState) => void): ListenerSubscription
}
