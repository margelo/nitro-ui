import { createContext, useContext, useMemo, useSyncExternalStore } from 'react'
import type { NavigationTabs } from './specs/NavigationTabs.nitro'

export const BottomTabsContext = createContext<NavigationTabs | undefined>(undefined)

/**
 * Returns the height of the enclosing bottom tab navigator's native tab bar in points, and subscribes to changes.
 * It runs from the top of the bar to the bottom of the navigator, so it includes the bottom safe area under the bar.
 * On iOS, screens extend under the bar and their safe area insets already include it. On Android, screens end above the bar.
 * It is `0` until the bar is laid out, and while no bar shows at the bottom, such as on an iPad that shows its tabs at the top.
 * @throws When called outside a screen of a bottom tab navigator.
 */
export function useBottomTabBarHeight(): number {
  const tabs = useContext(BottomTabsContext)
  if (tabs === undefined) {
    throw new Error('useBottomTabBarHeight must be used inside a screen of a bottom tab navigator.')
  }
  const store = useMemo(() => ({
    getSnapshot: () => tabs.tabBarHeight,
    subscribe: (onChange: () => void) => {
      const subscription = tabs.addOnTabBarHeightChangedListener(onChange)
      return subscription.remove
    },
  }), [tabs])
  return useSyncExternalStore(store.subscribe, store.getSnapshot)
}
