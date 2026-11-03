import { useMemo, useSyncExternalStore } from 'react'
import type { ViewController } from 'react-nitro-renderer/hybrids'

/** Observes a screen's native content size, including changes during rotation. */
export function useViewControllerSize(controller: ViewController) {
  const store = useMemo(() => {
    const view = controller.view
    const initial = view.getFrame()
    let snapshot = { width: initial.width, height: initial.height }
    return {
      getSnapshot: () => {
        const frame = view.getFrame()
        if (frame.width === snapshot.width && frame.height === snapshot.height) {
          return snapshot
        }
        snapshot = { width: frame.width, height: frame.height }
        return snapshot
      },
      subscribe: (onChange: () => void) => {
        const subscription = controller.addOnSizeChangedListener(onChange)
        return subscription.remove
      },
    }
  }, [controller])
  return useSyncExternalStore(store.subscribe, store.getSnapshot)
}
