import type { ModuleFederationRuntimePlugin } from '@module-federation/runtime'
import type { types } from '@module-federation/runtime-core'
import { containerGlobal, containerProtocol, type ContainerInfo } from './protocol'
import { splitSignature, verifySignature, type SignedBundle } from './signature'

type NitroContainer = types.RemoteEntryExports & { nitro: ContainerInfo }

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

// The first bytes of a Hermes bytecode file.
const hermesBytecodeMagic = [0xc6, 0x1f, 0xbc, 0x03, 0xc1, 0x03, 0x19, 0x1f]

// Bundles that `preloadRemote` downloaded and no container has run yet, by entry URL.
const downloads = new Map<string, Promise<ArrayBuffer>>()

function buildName(development: boolean) {
  return development ? 'development' : 'production'
}

async function fetchBundle(name: string, entry: string): Promise<ArrayBuffer> {
  const response = await fetch(entry)
  if (!response.ok) {
    throw new Error(`Loading remote ${name} from ${entry} failed with HTTP status ${response.status}.`)
  }

  return response.arrayBuffer()
}

/** Downloads a remote's bundle once, without running it. */
export function downloadRemote(name: string, entry: string): Promise<ArrayBuffer> {
  const existing = downloads.get(entry)
  if (existing !== undefined) {
    return existing
  }

  const download = fetchBundle(name, entry)
  downloads.set(entry, download)

  // Let a later load retry a failed download.
  download.catch(() => {
    if (downloads.get(entry) === download) {
      downloads.delete(entry)
    }
  })

  return download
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

function isNitroContainer(value: unknown): value is NitroContainer {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const hasGet = 'get' in value && typeof value.get === 'function'
  const hasInit = 'init' in value && typeof value.init === 'function'
  if (!hasGet || !hasInit) {
    return false
  }

  if (!('nitro' in value) || typeof value.nitro !== 'object' || value.nitro === null) {
    return false
  }

  const info = value.nitro
  const hasProtocol = 'protocol' in info && typeof info.protocol === 'number'
  const hasDevelopment = 'development' in info && typeof info.development === 'boolean'
  return hasProtocol && hasDevelopment
}

/** How the nitro-ui-mf runtime plugin loads remotes. */
export interface RuntimePluginOptions {
  /** `Platform.OS`, which replaces `[platform]` in remote entries. */
  platform: string
  signing: SigningOptions | undefined
}

/**
 * Loads remote containers into the Hermes runtime for Module Federation.
 * The nitro-ui-mf plugin registers it when it initializes the host.
 */
export function nitroUIRuntimePlugin(options: RuntimePluginOptions): ModuleFederationRuntimePlugin {
  const { platform, signing } = options

  return {
    name: 'nitro-ui-mf',

    // Runs for remotes from app.json and from `registerRemotes`, including a replacement with `force`.
    beforeRegisterRemote(args) {
      const { remote, origin } = args

      // Module Federation removes a remote's shared packages by the remote's name, so a remote named like the host would remove the host's.
      if (remote.name === origin.name) {
        throw new Error(`The remote ${remote.name} has the host's name. Give the host or the remote another name.`)
      }

      // Module Federation deletes this global when it replaces the remote, so it must not be a real global such as `fetch`.
      remote.entryGlobalName = containerGlobal(remote.name)

      if ('entry' in remote) {
        remote.entry = remote.entry.split('[platform]').join(platform)
      }

      return args
    },

    // Runs only when Module Federation registers the remote, unlike `beforeRegisterRemote`,
    // so `registerRemotes` without `force` for a registered remote keeps its preloaded bundle.
    registerRemote(args) {
      const { remote } = args

      // A replacement with the same URL downloads the bundle again.
      if ('entry' in remote) {
        downloads.delete(remote.entry)
      }

      return args
    },

    async loadEntry({ remoteInfo }) {
      const { name, entry, entryGlobalName } = remoteInfo

      // A development host whose app was built with an older nitro-ui-runtime lacks the global.
      if (typeof __nitroUIEvaluateBundle !== 'function') {
        throw new Error(`Loading remote ${name} needs the nitro-ui-runtime version of this nitro-ui-mf. Rebuild the app.`)
      }

      const bytes = await downloadRemote(name, entry)
      downloads.delete(entry)

      const bundle = splitSignature(bytes)
      const verified = checkSignature(bundle, name, signing)

      // Hermes doesn't check bytecode for safety, so only code that the host verified may be bytecode.
      if (!verified && isHermesBytecode(bundle.code)) {
        throw new Error(`Remote ${name} is Hermes bytecode, which only runs with a signature that the host verifies. Set "signing" in the host's nitro-ui-mf options.`)
      }

      // A container from an earlier version of the remote must not pass for this one.
      Reflect.deleteProperty(globalThis, entryGlobalName)

      // Runs JavaScript source or Hermes bytecode, which `nitro-ui bundle --release` builds.
      __nitroUIEvaluateBundle(bundle.code, entry)

      const container: unknown = Reflect.get(globalThis, entryGlobalName)
      if (!isNitroContainer(container)) {
        throw new Error(`${entry} did not publish a nitro-ui-mf container named ${name}. Build the remote with the nitro-ui-mf plugin and "exposes".`)
      }

      const { protocol, development } = container.nitro
      if (protocol !== containerProtocol) {
        throw new Error(`Remote ${name} uses nitro-ui-mf protocol ${protocol}, but this host uses protocol ${containerProtocol}. Build both with the same nitro-ui-mf version.`)
      }

      if (development !== __DEV__) {
        throw new Error(`Remote ${name} is a ${buildName(development)} build, but this host is a ${buildName(__DEV__)} build.`)
      }

      return container
    },
  }
}
