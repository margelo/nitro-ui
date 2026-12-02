import type { ModuleFederationRuntimePlugin } from '@module-federation/runtime'
import type { types } from '@module-federation/runtime-core'
import { containerGlobal, containerProtocol, type ContainerInfo } from './protocol'

type NitroContainer = types.RemoteEntryExports & { nitro: ContainerInfo }

// The first bytes of a Hermes bytecode file.
const hermesBytecodeMagic = [0xc6, 0x1f, 0xbc, 0x03, 0xc1, 0x03, 0x19, 0x1f]

// Bundles that `preloadRemote` downloaded and no container has run yet, by entry URL.
const downloads = new Map<string, Promise<ArrayBuffer>>()

function buildName(development: boolean) {
  return development ? 'development' : 'production'
}

async function fetchBundle(name: string, entry: string): Promise<ArrayBuffer> {
  if (!__DEV__) {
    throw new Error('nitro-ui-mf only loads remotes in development builds. Release builds need signed bundles, which it does not verify yet.')
  }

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
}

/**
 * Loads remote containers into the Hermes runtime for Module Federation.
 * The nitro-ui-mf plugin registers it when it initializes the host.
 */
export function nitroUIRuntimePlugin(options: RuntimePluginOptions): ModuleFederationRuntimePlugin {
  const { platform } = options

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

      const code = await downloadRemote(name, entry)
      downloads.delete(entry)

      // Hermes doesn't check bytecode for safety, so it may only run bytecode whose signature the host verified.
      if (isHermesBytecode(code)) {
        throw new Error(`Remote ${name} is Hermes bytecode, which nitro-ui-mf only runs once it can verify signatures. Build the remote without --release.`)
      }

      // A container from an earlier version of the remote must not pass for this one.
      Reflect.deleteProperty(globalThis, entryGlobalName)

      __nitroUIEvaluateBundle(code, entry)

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
