import { useContext, useMemo, useSyncExternalStore } from 'react'
import { RootContext } from '../contexts/RootContext'
import type { EdgeInsets } from '../specs/EdgeInsets'
import type { ViewController } from '../specs/ViewController.nitro'
import { useRootContext } from './useRootContext'

const NOOP_UNSUBSCRIBE = () => {}
const NOOP_SUBSCRIBE = () => NOOP_UNSUBSCRIBE
const GET_UNDEFINED = () => undefined

function createSafeAreaStore(viewController: ViewController) {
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
}

/**
 * Returns the closest view controller's root view safe area in points and subscribes to changes.
 * The returned {@linkcode EdgeInsets} retain their identity while values are unchanged.
 * @throws When called outside a root created by renderRoot().
 */
export function useSafeAreaInsets(): EdgeInsets {
  const viewController = useRootContext()
  const store = useMemo(() => createSafeAreaStore(viewController), [viewController])
  return useSyncExternalStore(store.subscribe, store.getSnapshot)
}

/**
 * Like {@linkcode useSafeAreaInsets}, but stays inactive when `enabled` is `false` without
 * requiring a view controller root or subscribing to inset changes while keeping hook order fixed.
 */
export function useOptionalSafeAreaInsets(enabled: boolean): EdgeInsets | undefined {
  const viewController = useContext(RootContext)
  if (enabled && viewController === undefined) {
    throw new Error('This hook must be used inside a NitroUI root created by renderRoot().')
  }
  const store = useMemo(() => {
    if (!enabled || viewController === undefined) {
      return {
        subscribe: NOOP_SUBSCRIBE,
        getSnapshot: GET_UNDEFINED,
      }
    }
    return createSafeAreaStore(viewController)
  }, [enabled, viewController])
  return useSyncExternalStore(store.subscribe, store.getSnapshot)
}
