import type { types } from '@module-federation/runtime-core'
import { containerGlobal, containerProtocol, type ContainerInfo } from './protocol'
import { highestSatisfying } from './semver'

type ShareScope = types.ShareScopeMap[string]

/** The modules a remote exposes, keyed by request such as `./Greeting`. */
export type ExposedModules = Readonly<Record<string, () => Promise<unknown>>>

/** A remote that this remote loads, as its app.json lists it. */
interface ContainerRemote {
  name: string
  alias?: string
  entry: string
}

/** The part of the host's nitro-ui-mf that a remote registers its own remotes with. */
interface HostFederation {
  registerRemotes(remotes: ContainerRemote[]): void
}

/** What a remote's container needs besides its modules. */
export interface ContainerOptions {
  /** The remotes that this remote loads. */
  remotes: ContainerRemote[]
  /** Imports the host's nitro-ui-mf, which only resolves once the host shares it with this remote. */
  federation?: () => Promise<HostFederation>
  /** The version of the remote that `nitro-ui-mf start` built. */
  hot?: number
}

// Set by the host when it initializes the container, before any exposed module runs.
let shareScope: ShareScope | undefined

/**
 * Publishes this bundle as the Module Federation container of the remote `name`.
 *
 * The nitro-ui-mf plugin generates the call from `exposes` and `remotes` in the remote's app.json.
 * The bundler inlines each `import()`, so an exposed module runs when a host first requests it.
 */
export function exposeContainer(name: string, modules: ExposedModules, options: ContainerOptions): void {
  const entries = Object.entries(modules)
  const loaders = new Map(entries)
  const info: ContainerInfo = { protocol: containerProtocol, development: __DEV__, hot: options.hot }

  const container = {
    nitro: info,

    async init(scope: ShareScope) {
      shareScope = scope

      // Registers this remote's remotes with the host's Module Federation instance, which loads every remote.
      // Remotes with a name that the host or another remote already registered keep their entries.
      if (options.federation !== undefined && options.remotes.length > 0) {
        const federation = await options.federation()
        federation.registerRemotes(options.remotes)
      }
    },

    async get(request: string) {
      const load = loaders.get(request)
      if (load === undefined) {
        throw new Error(`Remote ${name} does not expose ${request}.`)
      }

      const exports = await load()
      return () => exports
    },
  }

  Reflect.set(globalThis, containerGlobal(name), container)
}

/**
 * Called by the modules that nitro-ui-mf puts in place of shared packages in a remote.
 * @param range The versions of the host's copy that the remote accepts, as Module Federation's `requiredVersion`.
 */
export function sharedModule(name: string, range: string): unknown {
  if (shareScope === undefined) {
    throw new Error(`The host has not initialized this remote, so it cannot provide ${name}. Load the remote with loadRemote.`)
  }

  const versions = shareScope[name]
  const available = versions === undefined ? [] : Object.keys(versions)
  if (versions === undefined || available.length === 0) {
    throw new Error(`The host does not share ${name}. Add it to the shared list of the host's nitro-ui-mf plugin.`)
  }

  const version = highestSatisfying(available, range)
  const shared = version === undefined ? undefined : versions[version]
  if (version === undefined || shared === undefined) {
    throw new Error(`This remote needs ${name} ${range}, but the host shares ${available.join(', ')}. Build the remote with a version the host shares, or widen its requiredVersion.`)
  }

  if (shared.lib === undefined) {
    throw new Error(`The host shares ${name} ${version} without a loaded module.`)
  }

  const module: unknown = shared.lib()
  return module
}
