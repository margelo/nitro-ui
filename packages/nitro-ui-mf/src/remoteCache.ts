import { RemoteCache } from './specs/RemoteCache.nitro'

let cache: RemoteCache | undefined

function remoteCache(): RemoteCache {
  if (cache === undefined) {
    cache = new RemoteCache()
  }

  return cache
}

function warn(message: string, error: unknown) {
  if (__DEV__) {
    console.warn(`nitro-ui-mf: ${message}`, error)
  }
}

/**
 * Reads the bundle that remote `name` cached from `entry`.
 * A cache that fails to read counts as empty, because the host can download the remote again.
 */
export async function readCachedBundle(name: string, entry: string): Promise<ArrayBuffer | undefined> {
  try {
    return await remoteCache().read(name, entry)
  } catch (error) {
    warn(`Reading the cached bundle of remote ${name} failed.`, error)
    return undefined
  }
}

/** Caches a bundle that passed the host's checks. A remote that can't be cached still loads from the network. */
export async function writeCachedBundle(name: string, entry: string, bytes: ArrayBuffer): Promise<void> {
  try {
    await remoteCache().write(name, entry, bytes)
  } catch (error) {
    warn(`Caching the bundle of remote ${name} failed.`, error)
  }
}

/** Removes a cached bundle that failed to load, so the next load downloads the remote again. */
export async function removeCachedBundle(name: string): Promise<void> {
  try {
    await remoteCache().remove(name)
  } catch (error) {
    warn(`Removing the cached bundle of remote ${name} failed.`, error)
  }
}

/**
 * Removes cached remote bundles from the device, so the next load of each remote downloads it again.
 * @param names The remotes to remove. Removes every remote's bundle when omitted.
 */
export async function clearRemoteCache(names?: string[]): Promise<void> {
  if (names === undefined) {
    await remoteCache().clear()
    return
  }

  await Promise.all(names.map((name) => remoteCache().remove(name)))
}
