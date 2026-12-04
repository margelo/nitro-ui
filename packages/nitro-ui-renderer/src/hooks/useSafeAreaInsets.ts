import { useMemo, useSyncExternalStore } from 'react'
import type { EdgeInsets } from '../specs/EdgeInsets'
import { useRootContext } from './useRootContext'

/**
 * Returns the closest view controller's root view safe area in points and subscribes to changes.
 * The returned {@linkcode EdgeInsets} retain their identity while values are unchanged.
 * @throws When called outside a root created by renderRoot().
 */
export function useSafeAreaInsets(): EdgeInsets {
  const viewController = useRootContext()
  const store = useMemo(() => {
    const view = viewController.view
    let snapshot = view.safeAreaInsets
    return {
      getSnapshot: () => {
        const insets = view.safeAreaInsets
        const isUnchanged = insets.top === snapshot.top &&
          insets.right === snapshot.right &&
          insets.bottom === snapshot.bottom &&
          insets.left === snapshot.left
        if (isUnchanged) {
          return snapshot
        }
        snapshot = insets
        return snapshot
      },
      subscribe: (onChange: () => void) => {
        const subscription = viewController.addOnSafeAreaInsetsChangedListener(onChange)
        return subscription.remove
      },
    }
  }, [viewController])

  return useSyncExternalStore(store.subscribe, store.getSnapshot)
}
