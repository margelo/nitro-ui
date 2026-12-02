import { readCachedBundle, removeCachedBundle, writeCachedBundle } from './remoteCache'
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

/** A remote's bundle that passed the host's checks, without its signature. */
export interface PreparedBundle {
  code: ArrayBuffer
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

// Bundles that `preloadRemote` prepared and no container has run yet, by entry URL.
const preparedBundles = new Map<string, Promise<PreparedBundle>>()

/** Sets the signing options that every remote bundle is checked with. */
export function configureSigning(signing: SigningOptions | undefined): void {
  hostSigning = signing
}

async function fetchBundle(name: string, entry: string): Promise<ArrayBuffer> {
  const response = await fetch(entry)
  if (!response.ok) {
    throw new Error(`Loading remote ${name} from ${entry} failed with HTTP status ${response.status}.`)
  }

  return response.arrayBuffer()
}

/**
 * Release builds use the bundle cached from the same URL, so a remote loads offline and a new URL loads a new version.
 * Development builds download it every time, because dev servers rebuild remotes at the same URL, and use the cache offline.
 */
async function loadBundle(name: string, entry: string): Promise<LoadedBundle> {
  if (!__DEV__) {
    const cached = await readCachedBundle(name, entry)
    if (cached !== undefined) {
      return { bytes: cached, cached: true }
    }
  }

  try {
    const bytes = await fetchBundle(name, entry)
    return { bytes: bytes, cached: false }
  } catch (error) {
    if (!__DEV__) {
      throw error
    }

    const cached = await readCachedBundle(name, entry)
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

/** Checks a bundle against the host's signing options, and caches it once it passes. */
async function checkBundle(name: string, entry: string, loaded: LoadedBundle): Promise<PreparedBundle> {
  const bundle = splitSignature(loaded.bytes)
  const verified = checkSignature(bundle, name, hostSigning)

  // Hermes doesn't check bytecode for safety, so only code that the host verified may be bytecode.
  if (!verified && isHermesBytecode(bundle.code)) {
    throw new Error(`Remote ${name} is Hermes bytecode, which only runs with a signature that the host verifies. Set "signing" in the host's nitro-ui-mf options.`)
  }

  if (!loaded.cached) {
    await writeCachedBundle(name, entry, loaded.bytes)
  }

  return { code: bundle.code }
}

async function prepareBundle(name: string, entry: string): Promise<PreparedBundle> {
  const loaded = await loadBundle(name, entry)

  try {
    return await checkBundle(name, entry, loaded)
  } catch (error) {
    if (!loaded.cached) {
      throw error
    }

    // A cached bundle can fail a check that it passed before, such as after the host's key changes.
    await removeCachedBundle(name)
    const bytes = await fetchBundle(name, entry)

    return checkBundle(name, entry, { bytes: bytes, cached: false })
  }
}

/** Loads and checks a remote's bundle once, without running it. */
export function prepareRemote(name: string, entry: string): Promise<PreparedBundle> {
  const existing = preparedBundles.get(entry)
  if (existing !== undefined) {
    return existing
  }

  const prepared = prepareBundle(name, entry)
  preparedBundles.set(entry, prepared)

  // Let a later load retry a remote that failed.
  prepared.catch(() => {
    if (preparedBundles.get(entry) === prepared) {
      preparedBundles.delete(entry)
    }
  })

  return prepared
}

/** Returns a remote's prepared bundle for its container to run, and forgets it, so a later load prepares the remote again. */
export function takePreparedRemote(name: string, entry: string): Promise<PreparedBundle> {
  const prepared = prepareRemote(name, entry)
  preparedBundles.delete(entry)

  return prepared
}

/** Forgets a bundle that `preloadRemote` prepared, such as when its remote is replaced. */
export function forgetPreparedRemote(entry: string): void {
  preparedBundles.delete(entry)
}
