import type { ListenerSubscription } from './specs/ListenerSubscription'
import type { Size } from './specs/Size'
import type { Window } from './specs/Window.nitro'

export interface WindowSizeStore {
  readonly getSnapshot: () => Size
  readonly subscribe: (onChange: () => void) => () => void
}

const stores = new WeakMap<Window, WindowSizeStore>()

function isSameSize(left: Size, right: Size): boolean {
  return left.width === right.width && left.height === right.height
}

function createWindowSizeStore(window: Window): WindowSizeStore {
  let snapshot: Size | undefined
  let taskSize: Size | undefined
  const subscribers = new Set<() => void>()
  let subscription: ListenerSubscription | undefined

  const clearTaskSize = () => {
    taskSize = undefined
  }

  const getSnapshot = (): Size => {
    if (taskSize === undefined) {
      const current = window.size
      if (snapshot === undefined || !isSameSize(current, snapshot)) {
        snapshot = current
      }
      taskSize = snapshot
      queueMicrotask(clearTaskSize)
    }
    return taskSize
  }

  const subscribe = (onChange: () => void): (() => void) => {
    if (subscription === undefined) {
      subscription = window.addOnSizeChangedListener((next) => {
        if (snapshot !== undefined && isSameSize(next, snapshot)) return
        const shouldScheduleClear = taskSize === undefined
        snapshot = next
        taskSize = snapshot
        if (shouldScheduleClear) {
          queueMicrotask(clearTaskSize)
        }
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
      taskSize = undefined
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
