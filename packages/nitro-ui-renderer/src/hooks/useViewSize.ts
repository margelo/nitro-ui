import { useCallback, useState, useSyncExternalStore } from 'react'
import type { Size } from '../specs/Size'
import type { View } from '../specs/View.nitro'

interface SizeStore {
  getSnapshot(): Size | undefined
  subscribe(onChange: () => void): () => void
}

const detached: SizeStore = {
  getSnapshot: () => undefined,
  subscribe: () => () => {},
}

/**
 * Attach `ref` to a native view to read its layout size in points.
 * `size` is undefined until the first layout and while the ref is detached.
 */
export function useViewSize() {
  const [store, setStore] = useState(detached)
  const ref = useCallback((view: View | null) => {
    if (view === null) return

    // The renderer applies layout before attaching refs. Publish the first measurement
    // in the layout phase, without waiting for React's passive store subscription.
    const { width, height } = view.getFrame()
    let size: Size = { width: width, height: height }
    let notify: (() => void) | undefined
    const subscription = view.addOnSizeChangedListener(next => {
      size = next
      notify?.()
    })
    setStore({
      getSnapshot: () => size,
      subscribe: onChange => {
        notify = onChange
        return () => { notify = undefined }
      },
    })
    return () => {
      subscription.remove()
      setStore(detached)
    }
  }, [])
  const size = useSyncExternalStore(store.subscribe, store.getSnapshot)
  return { ref: ref, size: size }
}
