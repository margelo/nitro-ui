import { useMemo, useSyncExternalStore } from 'react'
import { useRootContext } from './useRootContext'

/** Additional bottom padding required above the safe area to avoid a docked keyboard. */
export function useKeyboardInset(): number {
  const controller = useRootContext()
  const store = useMemo(() => ({
    getSnapshot: () => controller.keyboardInset,
    subscribe: (onChange: () => void) => {
      const subscription = controller.addOnKeyboardInsetChangedListener(onChange)
      return subscription.remove
    },
  }), [controller])
  return useSyncExternalStore(store.subscribe, store.getSnapshot)
}
