import type { ListenerSubscription } from './specs/ListenerSubscription'
import type { Size } from './specs/Size'
import type { Window } from './specs/Window.nitro'

export interface WindowSizeStore {
  readonly getSnapshot: () => Readonly<Size>
  readonly subscribe: (onChange: () => void) => () => void
}

const stores = new WeakMap<Window, WindowSizeStore>()

function isSameSize(left: Readonly<Size>, right: Readonly<Size>): boolean {
  return left.width === right.width && left.height === right.height
}

function createWindowSizeStore(window: Window): WindowSizeStore {
  let snapshot: Readonly<Size> | undefined
  let hasTaskRead = false
  const subscribers = new Set<() => void>()
  let subscription: ListenerSubscription | undefined

  const clearTaskRead = () => {
    hasTaskRead = false
  }

  const getSnapshot = (): Readonly<Size> => {
    if (!hasTaskRead || snapshot === undefined) {
      const current = window.size
      if (snapshot === undefined || !isSameSize(current, snapshot)) {
        snapshot = current
      }
      if (!hasTaskRead) {
        hasTaskRead = true
        queueMicrotask(clearTaskRead)
      }
    }
    return snapshot
  }

  const subscribe = (onChange: () => void): (() => void) => {
    if (subscription === undefined) {
      // Clear any pre-subscribe task read so React's post-subscribe snapshot check sees resizes
      // that happened between render and subscription.
      hasTaskRead = false
      subscription = window.addOnSizeChangedListener(() => {
        // Treat the native resize event as an invalidation rather than deduping against `snapshot`.
        // Another render in the same layout pass may have refreshed `snapshot` via `getSnapshot()`,
        // so every subscriber must be notified to re-check its own snapshot via React's `Object.is`.
        hasTaskRead = false
        for (const subscriber of [...subscribers]) {
          subscriber()
        }
      })
    }
    subscribers.add(onChange)
    return () => {
      subscribers.delete(onChange)
      if (subscribers.size > 0) return
      subscription?.remove()
      subscription = undefined
      hasTaskRead = false
    }
  }

  return {
    getSnapshot: getSnapshot,
    subscribe: subscribe,
  }
}

/**
 * Returns a shared external store for {@linkcode window}'s size.
 * Multiple hooks reading the same window share one native listener and one native size read per task.
 */
export function getWindowSizeStore(window: Window): WindowSizeStore {
  const existing = stores.get(window)
  if (existing !== undefined) return existing
  const store = createWindowSizeStore(window)
  stores.set(window, store)
  return store
}
