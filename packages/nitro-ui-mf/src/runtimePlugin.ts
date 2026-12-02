import type { ModuleFederationRuntimePlugin } from '@module-federation/runtime'
import type { types } from '@module-federation/runtime-core'
import { containerProtocol, type ContainerInfo } from './protocol'

type NitroContainer = types.RemoteEntryExports & { nitro: ContainerInfo }

// Bundles that `preloadRemote` downloaded and no container has run yet, by entry URL.
const downloads = new Map<string, Promise<string>>()

function buildName(development: boolean) {
  return development ? 'development' : 'production'
}

/** Downloads a remote's bundle once, without running it. */
export function downloadRemote(name: string, entry: string): Promise<string> {
  const existing = downloads.get(entry)
  if (existing !== undefined) {
    return existing
  }

  const download = (async () => {
    if (!__DEV__) {
      throw new Error('nitro-ui-mf only loads remotes in development builds. Release builds need signed bundles from a native cache, which it does not have yet.')
    }

    const response = await fetch(entry)
    if (!response.ok) {
      throw new Error(`Loading remote ${name} from ${entry} failed with HTTP status ${response.status}.`)
    }

    return response.text()
  })()

  downloads.set(entry, download)

  // Let a later load retry a failed download.
  download.catch(() => {
    if (downloads.get(entry) === download) {
      downloads.delete(entry)
    }
  })

  return download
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

/**
 * Loads remote containers into the Hermes runtime for Module Federation.
 * The nitro-ui-mf plugin registers it when it initializes the host.
 */
export function nitroUIRuntimePlugin(): ModuleFederationRuntimePlugin {
  return {
    name: 'nitro-ui-mf',

    async loadEntry({ remoteInfo }) {
      const { name, entry, entryGlobalName } = remoteInfo
      const code = await downloadRemote(name, entry)

      // A later load of the same URL, such as after `registerRemotes` with `force`, downloads it again.
      downloads.delete(entry)

      // An indirect eval runs the bundle in the global scope, as the dev client does with hot updates.
      globalThis.eval(`${code}\n//# sourceURL=${entry}\n`)

      const container: unknown = Reflect.get(globalThis, entryGlobalName)
      if (!isNitroContainer(container)) {
        throw new Error(`${entry} did not publish a nitro-ui-mf container named ${entryGlobalName}. Build the remote with the nitro-ui-mf plugin and "exposes".`)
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
