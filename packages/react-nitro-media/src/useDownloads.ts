import { useSyncExternalStore } from 'react'
import type { Download, MediaDownloads } from './specs/MediaDownloads.nitro'
import { createStore, type Store } from './store'

const stores = new WeakMap<MediaDownloads, Store<Download[]>>()

function getStore(manager: MediaDownloads): Store<Download[]> {
  const existing = stores.get(manager)
  if (existing !== undefined) return existing
  const store = createStore(
    () => manager.downloads,
    (onChange) => [manager.addOnDownloadsChangedListener(onChange)],
  )
  stores.set(manager, store)
  return store
}

/**
 * Reads every download and re-renders when one is added, makes progress,
 * changes state or is removed.
 *
 * @example
 * ```tsx
 * const [manager] = useState(() => new MediaDownloads())
 * const downloads = useDownloads(manager)
 * ```
 */
export function useDownloads(manager: MediaDownloads): Download[] {
  const store = getStore(manager)
  return useSyncExternalStore(store.subscribe, store.getSnapshot)
}
