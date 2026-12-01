import type { ListenerSubscription } from './specs/ListenerSubscription'

/** A native value that React can read with `useSyncExternalStore`. */
export interface Store<Value> {
  subscribe: (onChange: () => void) => () => void
  getSnapshot: () => Value
}

/**
 * Shares one native subscription between every hook reading a value.
 *
 * Snapshots change only on native events, or when a read finds a different value.
 * Without subscribers, a read is refreshed at most once per JS task, so React sees
 * a stable value during one render even for values that move continuously.
 */
export function createStore<Value>(
  read: () => Value,
  subscribeNative: (onChange: () => void) => ListenerSubscription[],
): Store<Value> {
  const listeners = new Set<() => void>()
  let subscriptions: ListenerSubscription[] = []
  // Read lazily, so creating a store does not touch the native object.
  let snapshot: { value: Value } | undefined
  let isFresh = false
  const refresh = () => {
    const next = read()
    if (snapshot === undefined || !isSameValue(snapshot.value, next)) {
      snapshot = { value: next }
    }
    return snapshot.value
  }
  const update = () => {
    const previous = snapshot
    if (refresh() === previous?.value) return
    for (const listener of listeners) listener()
  }
  return {
    subscribe: (onChange) => {
      if (listeners.size === 0) {
        subscriptions = subscribeNative(update)
        refresh()
      }
      listeners.add(onChange)
      return () => {
        listeners.delete(onChange)
        if (listeners.size > 0) return
        for (const subscription of subscriptions) subscription.remove()
        subscriptions = []
      }
    },
    getSnapshot: () => {
      if (snapshot !== undefined && (listeners.size > 0 || isFresh)) return snapshot.value
      isFresh = true
      queueMicrotask(() => {
        isFresh = false
      })
      return refresh()
    },
  }
}

/** Compares plain data from native: primitives, arrays and objects of them. */
export function isSameValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false
    return a.every((value, index) => isSameValue(value, b[index]))
  }
  const keys = Object.keys(a)
  if (keys.length !== Object.keys(b).length) return false
  return keys.every((key) => isSameValue(Reflect.get(a, key), Reflect.get(b, key)))
}
