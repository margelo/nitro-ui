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

// A remote's manifest takes a cache slot of its own next to the remote's bundle.
function manifestSlot(remote: string): string {
  return `${remote} manifest`
}

/** Keeps a remote's manifest, which an offline host reads instead of downloading it. */
export async function writeCachedManifest(remote: string, url: string, manifest: unknown): Promise<void> {
  const bytes = new TextEncoder().encode(JSON.stringify(manifest))
  await writeCachedBundle(manifestSlot(remote), url, bytes.buffer)
}

/** Reads the manifest that remote `remote` cached from `url`, or undefined when it has none. */
export async function readCachedManifest(remote: string, url: string): Promise<unknown> {
  const bytes = await readCachedBundle(manifestSlot(remote), url)
  if (bytes === undefined) {
    return undefined
  }

  try {
    const text = new TextDecoder().decode(bytes)
    return JSON.parse(text)
  } catch (error) {
    warn(`The cached manifest of remote ${remote} is not JSON.`, error)
    return undefined
  }
}

/** Removes a remote's cached bundle and manifest, such as when another remote with its name replaces it. */
export async function removeCachedRemote(name: string): Promise<void> {
  try {
    await removeCachedBundles([name])
  } catch (error) {
    warn(`Removing the cached bundle of remote ${name} failed.`, error)
  }
}

/** Removes the cached bundles and manifests of the remotes with these names, or of every remote. */
export async function removeCachedBundles(names: string[] | undefined): Promise<void> {
  if (names === undefined) {
    await remoteCache().clear()
    return
  }

  const slots = names.flatMap((name) => [name, manifestSlot(name)])
  await Promise.all(slots.map((slot) => remoteCache().remove(slot)))
}
