import { Android, iOS } from 'nitro-core'
import type { View, ViewController } from 'nitro-ui-renderer/hybrids'
import type { ListenerSubscription } from 'nitro-ui-renderer'

export * from '#nitro/NavigationSplit'

/**
 * How a split navigator arranges its sidebar and detail when both fit.
 * - `automatic`: The system chooses from the available width.
 * - `detailOnly`: The sidebar is hidden.
 * - `sidebarBesideDetail`: The sidebar sits beside the detail.
 * - `sidebarOverDetail`: The sidebar covers part of the detail.
 */
export type SplitDisplayMode = 'automatic' | 'detailOnly' | 'sidebarBesideDetail' | 'sidebarOverDetail'

/**
 * How showing the sidebar affects the detail, matching `UISplitViewController.SplitBehavior`.
 * - `automatic`: The system chooses from the available width.
 * - `tile`: The detail narrows to make room.
 * - `overlay`: The sidebar covers part of the detail.
 * - `displace`: The detail keeps its width and moves partly off screen.
 */
export type SplitBehavior = 'automatic' | 'tile' | 'overlay' | 'displace'

/**
 * Native host for the screens rendered by the split navigator.
 * Its first child is the screen shown in place of a detail and its second is the inspector.
 * The rest are the routes, starting with the sidebar.
 */
@Android({
  language: 'kotlin',
  implementation: { className: 'HybridNavigationSplit' },
})
@iOS({
  language: 'swift',
  implementation: { className: 'HybridNavigationSplit' },
})
export declare class NavigationSplit extends View {
  public constructor()
  /** Embeds the split controller in its enclosing screen controller. */
  attachTo(parent: ViewController): void
  /** Removes the split controller from its parent. */
  removeFromParent(): void
  /** Whether every route is on one stack because the columns don't fit. */
  readonly isCollapsed: boolean
  /** Observes changes to {@linkcode isCollapsed}. */
  addOnCollapsedChangedListener(listener: (isCollapsed: boolean) => void): ListenerSubscription
  /** Observes the number of screens a native back action pops. iOS has removed them by then, and Android removes them once React does. */
  addOnPopListener(listener: (count: number) => void): ListenerSubscription
  /** Shows the screens a native back action removed again, for when React keeps them. */
  restoreScreens(): void
  /** Keeps every route on one stack even when the columns fit. */
  prefersCollapsed: boolean
  /** How the sidebar and detail are arranged when both fit. */
  preferredDisplayMode: SplitDisplayMode
  /** How the sidebar and detail are arranged now, or were when both last fit. It is never `automatic`. */
  readonly displayMode: SplitDisplayMode
  /** Observes changes to {@linkcode displayMode} while the sidebar and detail both fit. */
  addOnDisplayModeChangedListener(listener: (displayMode: SplitDisplayMode) => void): ListenerSubscription
  /** Shows the sidebar while it and the detail both fit, whatever {@linkcode preferredDisplayMode} says. */
  showSidebar(): void
  /** Hides the sidebar while it and the detail both fit, whatever {@linkcode preferredDisplayMode} says. */
  hideSidebar(): void
  /** How showing the sidebar affects the detail. */
  preferredSplitBehavior: SplitBehavior
  /** Whether the navigation bar shows the system button that shows and hides the sidebar. */
  showsSidebarToggle: boolean
  /** The sidebar's preferred width in points. Unset, the system chooses it. */
  preferredSidebarWidth: number | undefined
  /** The narrowest the sidebar can get, in points. Unset, the system chooses it. */
  minimumSidebarWidth: number | undefined
  /** The widest the sidebar can get, in points. Unset, the system chooses it. */
  maximumSidebarWidth: number | undefined
  /** Whether the inspector shows: in a column at the trailing edge, or as a sheet where no column fits. */
  inspectorVisible: boolean
  /** Observes the inspector closing without React asking: the user closed it, or Android made room for the sidebar. */
  addOnInspectorHiddenListener(listener: () => void): ListenerSubscription
  /** The inspector column's width in points. Unset, the system chooses it. */
  preferredInspectorWidth: number | undefined
  /** The least width the detail keeps, in points. Android goes by it only for the inspector's column. Unset, the system chooses it. */
  minimumDetailWidth: number | undefined
}
