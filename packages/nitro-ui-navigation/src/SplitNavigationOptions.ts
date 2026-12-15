import type { ReactNode } from 'react'
import type { ColorValue } from 'nitro-ui-renderer'
import type { createSplitNavigator } from './createSplitNavigator'
import type { useSplitView } from './useSplitView'

/** Screen options accepted by {@link createSplitNavigator}. */
export interface SplitNavigationOptions {
  /** Whether to show this screen’s native navigation bar. Defaults to true. */
  headerShown?: boolean
  /** Handles Android system Back while this screen is focused. The sidebar is focused while no screen is open from it. */
  onAndroidBackPress?: () => void
  /** The native navigation bar title. Defaults to the route name. */
  title?: string
  /** The color of the native navigation bar title and back button. Defaults to the system color, which follows light and dark mode. */
  headerTintColor?: ColorValue
  /**
   * This screen's inspector: a panel about the screen, in a column at the trailing edge, or in a sheet where no column fits.
   * It renders while the screen is focused, and shows after `showInspector()` from {@link useSplitView}, which keeps it shown for the screens focused later until it is hidden.
   * It is no route, so it can't contain a navigator.
   */
  inspector?: ReactNode
  /** The title of the inspector's navigation bar. Defaults to none. */
  inspectorTitle?: string
}
