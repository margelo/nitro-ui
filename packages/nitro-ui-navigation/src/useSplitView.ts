import { createContext, useContext, useMemo, useSyncExternalStore } from 'react'
import type { NavigationSplit, SplitDisplayMode } from './specs/NavigationSplit.nitro'

/** What a screen can read about the split navigator it is in. */
export interface SplitView {
  /** Whether every route is on one stack because the sidebar and detail don't fit side by side. */
  isCollapsed: boolean
  /** How the sidebar and detail are arranged now. While `isCollapsed` is `true`, it is how they were when both last fit. */
  displayMode: Exclude<SplitDisplayMode, 'automatic'>
  /**
   * Shows the sidebar beside or over the detail. It does nothing while `isCollapsed` is `true`.
   * Android shows it beside the detail only, and closes the inspector where that leaves the sidebar no room.
   */
  showSidebar: () => void
  /** Hides the sidebar, which leaves its width to the detail. It does nothing while `isCollapsed` is `true`. */
  hideSidebar: () => void
  /** Whether the focused screen's inspector shows. It is `false` while that screen has none. */
  isInspectorVisible: boolean
  /** Shows the inspector of the screen focused when it is called. It stays shown for the screens focused after it, until it is hidden. If that screen has no inspector, it does nothing. */
  showInspector: () => void
  /** Hides the inspector. */
  hideInspector: () => void
}

/** The part of {@link SplitView} that the native split decides. */
export type SplitLayout = Pick<SplitView, 'isCollapsed' | 'displayMode'>

export const SplitViewContext = createContext<SplitView | undefined>(undefined)

/**
 * Reads the layout of the enclosing split navigator and subscribes to changes.
 * @throws When called outside a split navigator.
 */
export function useSplitView(): SplitView {
  const splitView = useContext(SplitViewContext)
  if (splitView === undefined) {
    throw new Error('useSplitView must be used inside a split navigator.')
  }
  return splitView
}

export function shownDisplayMode(displayMode: SplitDisplayMode): Exclude<SplitDisplayMode, 'automatic'> {
  // `automatic` is a preference and not an arrangement, so the native split never reports it.
  return displayMode === 'automatic' ? 'sidebarBesideDetail' : displayMode
}

/** Observes the native split's layout, including changes as its window resizes. */
export function useSplitLayout(split: NavigationSplit, collapsed: boolean): SplitLayout {
  const store = useMemo(() => {
    let snapshot = { isCollapsed: split.isCollapsed, displayMode: shownDisplayMode(split.displayMode) }
    return {
      getSnapshot: () => {
        const isCollapsed = split.isCollapsed
        const displayMode = shownDisplayMode(split.displayMode)
        if (isCollapsed === snapshot.isCollapsed && displayMode === snapshot.displayMode) {
          return snapshot
        }
        snapshot = { isCollapsed: isCollapsed, displayMode: displayMode }
        return snapshot
      },
      subscribe: (onChange: () => void) => {
        const collapsedSubscription = split.addOnCollapsedChangedListener(onChange)
        const displayModeSubscription = split.addOnDisplayModeChangedListener(onChange)
        return () => {
          collapsedSubscription.remove()
          displayModeSubscription.remove()
        }
      },
    }
  }, [split])
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot)
  // The native split is told to collapse only after this render, and it is collapsed whenever it is told to.
  const isCollapsed = collapsed || state.isCollapsed
  const displayMode = state.displayMode
  return useMemo(() => ({ isCollapsed: isCollapsed, displayMode: displayMode }), [isCollapsed, displayMode])
}
