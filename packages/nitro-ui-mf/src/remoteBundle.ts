import { readCachedBundle, removeCachedBundle, removeCachedBundles, removeCachedRemote, writeCachedBundle, writeCachedManifest } from './remoteCache'
import { splitSignature, verifySignature, type SignedBundle } from './signature'

/** How a host checks the code signatures of its remotes. */
export interface SigningOptions {
  /** The RSA public key, in PEM format, that verifies remote bundles. */
  publicKey: string
  /**
   * `strict` requires every remote to be signed.
   * `lax` also runs unsigned JavaScript remotes in development builds. Release builds always require a signature.
   */
  verify: 'strict' | 'lax'
}

/** A remote's bundle that passed the host's checks. */
export interface PreparedBundle {
  /** The bundle with its signature, to cache once it runs. */
  bytes: ArrayBuffer
  /** The length of the bundle without its signature, which is what runs. */
  codeLength: number
  /** Whether the bundle came from the cache. */
  cached: boolean
}

/** Where a remote's bundle comes from. */
export interface RemoteSource {
  /** The URL the host downloads the bundle from. */
  url: string
  /** Names the bundle in the cache: its URL, and its build version when a manifest lists one. */
  key: string
}

/**
 * Describes the bundle at `url`. A manifest's build version changes with the bundle, so a manifest that lists a new
 * build for the same URL loads it instead of the cached one.
 */
export function remoteSource(url: string, buildVersion?: string): RemoteSource {
  if (buildVersion === undefined || buildVersion === '') {
    return { url: url, key: url }
  }

  return { url: url, key: `${url}#${buildVersion}` }
}

/** A prepared bundle that a container is about to run. */
export interface LoadingBundle {
  bundle: PreparedBundle
  /** The bundle's name in the cache. */
  key: string
  /** The remote's generation when its load started. */
  generation: number
}

/** A bundle that `preloadRemote` started preparing, with the cache name of the bundle it loads. */
interface PreparedRemote {
  key: string
  bundle: Promise<PreparedBundle>
}

/** A remote's bundle as downloaded or cached, before the host checks it. */
interface LoadedBundle {
  bytes: ArrayBuffer
  cached: boolean
}

// The first bytes of a Hermes bytecode file.
const hermesBytecodeMagic = [0xc6, 0x1f, 0xbc, 0x03, 0xc1, 0x03, 0x19, 0x1f]

// The host's signing options, which `initFederation` sets before any remote loads.
let hostSigning: SigningOptions | undefined

// Bundles that `preloadRemote` prepared and no container has run yet, by remote name.
const preparedBundles = new Map<string, PreparedRemote>()

// Increases when a remote is replaced or its cache cleared, so that a load that started before then doesn't cache its bundle.
const generations = new Map<string, number>()

function generation(name: string): number {
  return generations.get(name) ?? 0
}

/** Sets the signing options that every remote bundle is checked with. */
export function configureSigning(signing: SigningOptions | undefined): void {
  hostSigning = signing
}

async function fetchBundle(name: string, url: string): Promise<ArrayBuffer> {
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`Loading remote ${name} from ${url} failed with HTTP status ${response.status}.`)
  }

  return response.arrayBuffer()
}

/**
 * Release builds use the bundle cached from the same URL, so a remote loads offline and a new URL loads a new version.
 * Development builds download it every time, because dev servers rebuild remotes at the same URL, and use the cache offline.
 */
async function loadBundle(name: string, source: RemoteSource): Promise<LoadedBundle> {
  if (!__DEV__) {
    const cached = await readCachedBundle(name, source.key)
    if (cached !== undefined) {
      return { bytes: cached, cached: true }
    }
  }

  try {
    const bytes = await fetchBundle(name, source.url)
    return { bytes: bytes, cached: false }
  } catch (error) {
    if (!__DEV__) {
      throw error
    }

    const cached = await readCachedBundle(name, source.key)
    if (cached === undefined) {
      throw error
    }

    return { bytes: cached, cached: true }
  }
}

function isHermesBytecode(code: ArrayBuffer): boolean {
  if (code.byteLength < hermesBytecodeMagic.length) {
    return false
  }

  const start = new Uint8Array(code, 0, hermesBytecodeMagic.length)
  return hermesBytecodeMagic.every((byte, index) => start[index] === byte)
}

/**
 * Rejects a remote that the host's signing options don't allow it to run.
 * Returns whether the host verified the remote's signature.
 */
function checkSignature(bundle: SignedBundle, name: string, signing: SigningOptions | undefined): boolean {
  if (signing === undefined) {
    // Without a public key, development builds run remotes as they are, signed or not.
    if (!__DEV__) {
      throw new Error(`Release builds only run signed remotes. Set "signing" in the host's nitro-ui-mf options to load remote ${name}.`)
    }

    return false
  }

  if (bundle.token === undefined) {
    // Release builds require a signature even with `lax`.
    if (signing.verify !== 'lax' || !__DEV__) {
      throw new Error(`Remote ${name} is not signed. Sign it with \`nitro-ui-mf sign\`, or set "verify": "lax" to load unsigned remotes in development builds.`)
    }

    return false
  }

  verifySignature(bundle.code, bundle.token, signing.publicKey, name)

  return true
}

/** Checks a bundle against the host's signing options. */
function checkBundle(name: string, loaded: LoadedBundle): PreparedBundle {
  const bundle = splitSignature(loaded.bytes)
  const verified = checkSignature(bundle, name, hostSigning)

  // Hermes doesn't check bytecode for safety, so only code that the host verified may be bytecode.
  if (!verified && isHermesBytecode(bundle.code)) {
    throw new Error(`Remote ${name} is Hermes bytecode, which only runs with a signature that the host verifies. Set "signing" in the host's nitro-ui-mf options.`)
  }

  return { bytes: loaded.bytes, codeLength: bundle.code.byteLength, cached: loaded.cached }
}

/** Returns the part of a prepared bundle that runs. A preloaded bundle keeps one copy of its bytes until then. */
export function bundleCode(bundle: PreparedBundle): ArrayBuffer {
  if (bundle.codeLength === bundle.bytes.byteLength) {
    return bundle.bytes
  }

  return bundle.bytes.slice(0, bundle.codeLength)
}

async function prepareBundle(name: string, source: RemoteSource): Promise<PreparedBundle> {
  const loaded = await loadBundle(name, source)

  try {
    return checkBundle(name, loaded)
  } catch (error) {
    if (!loaded.cached) {
      throw error
    }

    // A cached bundle can fail a check that it passed before, such as after the host's key changes.
    await removeCachedBundle(name)
    const bytes = await fetchBundle(name, source.url)

    return checkBundle(name, { bytes: bytes, cached: false })
  }
}

/** Loads and checks a remote's bundle once, without running it. */
export function prepareRemote(name: string, source: RemoteSource): Promise<PreparedBundle> {
  const existing = preparedBundles.get(name)
  if (existing !== undefined && existing.key === source.key) {
    return existing.bundle
  }

  const prepared: PreparedRemote = { key: source.key, bundle: prepareBundle(name, source) }
  preparedBundles.set(name, prepared)

  // Let a later load retry a remote that failed.
  prepared.bundle.catch(() => {
    if (preparedBundles.get(name) === prepared) {
      preparedBundles.delete(name)
    }
  })

  return prepared.bundle
}

/** Returns a remote's prepared bundle for its container to run, and forgets it, so a later load prepares the remote again. */
export async function takePreparedRemote(name: string, source: RemoteSource): Promise<LoadingBundle> {
  // Lists the remote, so that clearing every remote's cache also stops this load from caching its bundle.
  const started = generation(name)
  generations.set(name, started)

  const bundle = prepareRemote(name, source)
  preparedBundles.delete(name)

  return { bundle: await bundle, key: source.key, generation: started }
}

/** A remote's manifest as the host downloaded it. */
export interface LoadedManifest {
  url: string
  json: unknown
}

/**
 * Caches a bundle once a module from it loaded, so that a bundle that fails to start never reaches the cache.
 * A remote replaced or cleared during the load keeps its replacement's cache.
 * @param manifest The manifest that listed the bundle. It goes into the cache after the bundle, so that an offline
 * host reads the manifest of a bundle that ran.
 */
export async function cacheRanBundle(name: string, loading: LoadingBundle, manifest: LoadedManifest | undefined): Promise<void> {
  if (generation(name) !== loading.generation) {
    return
  }

  if (!loading.bundle.cached) {
    await writeCachedBundle(name, loading.key, loading.bundle.bytes)
  }

  // The remote can be replaced or cleared while its bundle is written.
  if (manifest === undefined || generation(name) !== loading.generation) {
    return
  }

  await writeCachedManifest(name, manifest.url, manifest.json)
}

/**
 * Removes a cached bundle that failed to start, which would fail on every launch, so the next load downloads the remote again.
 * A remote's bundle can stop working with a host that changed, such as one that shares other package versions.
 */
export async function removeFailedBundle(name: string, loading: LoadingBundle): Promise<void> {
  if (loading.bundle.cached) {
    await removeCachedRemote(name)
  }
}

/** Forgets the bundle that the host prepared for a remote, such as when the remote is replaced. */
export function forgetRemote(name: string): void {
  preparedBundles.delete(name)
  generations.set(name, generation(name) + 1)
}

/**
 * Removes cached remote bundles from the device, and preloaded ones from memory, so the next load downloads them again.
 * A remote that already runs keeps running.
 * @param names The names of the remotes to remove. Removes every remote's bundle when omitted.
 */
export async function clearRemoteCache(names?: string[]): Promise<void> {
  if (names === undefined) {
    preparedBundles.clear()

    // Every load lists its remote here, so this stops each running load from caching its bundle.
    for (const name of generations.keys()) {
      generations.set(name, generation(name) + 1)
    }
  } else {
    for (const name of names) {
      forgetRemote(name)
    }
  }

  await removeCachedBundles(names)
}
