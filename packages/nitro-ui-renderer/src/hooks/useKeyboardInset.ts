import { useMemo, useSyncExternalStore } from 'react'
import { useRootContext } from './useRootContext'

/**
 * Additional bottom padding required above the safe area to avoid a docked keyboard.
 *
 * @deprecated Use `useKeyboardLayout` to move a view with the keyboard or change its style with it. This hook renders
 * the component on every frame while the keyboard moves, and the view falls behind the keyboard when the main thread
 * is busy. `useKeyboardLayout` renders nothing during the transition. Migration guide:
 * https://nitro-ui.com/docs/keyboard/use-keyboard-inset#migration
 */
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
