import type { types } from '@module-federation/runtime-core'
import { containerGlobal, containerProtocol, type ContainerInfo } from './protocol'
import { highestSatisfying, satisfies } from './semver'

type ShareScope = types.ShareScopeMap[string]
type Shared = types.Shared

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

// The name of this remote, which its container sets.
let containerName = 'remote'

/**
 * Publishes this bundle as the Module Federation container of the remote `name`.
 *
 * The nitro-ui-mf plugin generates the call from `exposes` and `remotes` in the remote's app.json.
 * The bundler inlines each `import()`, so an exposed module runs when a host first requests it.
 */
export function exposeContainer(name: string, modules: ExposedModules, options: ContainerOptions): void {
  containerName = name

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

/** How a remote's module asks for a shared package. The nitro-ui-mf plugin generates it from the remote's settings. */
export interface SharedRequirement {
  /** The versions the remote runs with, as Module Federation's `requiredVersion`. */
  requiredVersion: string
  singleton: boolean
  strictVersion: boolean
  /** The version of the remote's own copy, when the remote bundles one. */
  version?: string
}

/** A copy of a shared package that the remote can run. */
interface SharedChoice {
  version: string
  shared: Shared
}

function highestOf(versions: Record<string, Shared>, candidates: string[]): SharedChoice | undefined {
  const version = highestSatisfying(candidates, '*')
  const shared = version === undefined ? undefined : versions[version]
  if (version === undefined || shared === undefined) {
    return undefined
  }

  return { version: version, shared: shared }
}

/**
 * Chooses the copy of a shared package that the remote runs, as Module Federation does: a singleton runs the copy
 * that already runs, and other packages run the highest version that satisfies the remote's range, preferring
 * copies that already run over starting another one.
 */
function chooseShared(versions: Record<string, Shared>, requirement: SharedRequirement): SharedChoice | undefined {
  const available = Object.keys(versions).filter((version) => versions[version]?.lib !== undefined)
  const running = available.filter((version) => versions[version]?.loaded === true)

  if (requirement.singleton) {
    const runningCopy = highestOf(versions, running)
    if (runningCopy !== undefined) {
      return runningCopy
    }
  }

  const satisfying = available.filter((version) => satisfies(version, requirement.requiredVersion))
  const runningSatisfying = satisfying.filter((version) => running.includes(version))

  return highestOf(versions, runningSatisfying) ?? highestOf(versions, satisfying)
}

/** Shares the remote's own copy of a package, so that later remotes that accept its version run it too. */
function shareOwnCopy(scope: ShareScope, name: string, requirement: SharedRequirement, version: string, fallback: () => unknown): void {
  const versions = scope[name] ?? {}
  scope[name] = versions

  if (versions[version] !== undefined) {
    return
  }

  versions[version] = {
    version: version,
    from: containerName,
    lib: fallback,
    get: () => fallback,
    loaded: true,
    shareConfig: {
      singleton: requirement.singleton,
      requiredVersion: requirement.requiredVersion,
      strictVersion: requirement.strictVersion,
      eager: true,
    },
    scope: ['default'],
    useIn: [containerName],
    deps: [],
    strategy: 'loaded-first',
  }
}

/**
 * Called by the modules that nitro-ui-mf puts in place of shared packages in a remote.
 * @param fallback Loads the remote's own copy, which it bundles unless the package's settings say `import: false`.
 */
export function sharedModule(name: string, requirement: SharedRequirement, fallback?: () => unknown): unknown {
  if (shareScope === undefined) {
    throw new Error(`The host has not initialized this remote, so it cannot provide ${name}. Load the remote with loadRemote.`)
  }

  const versions = shareScope[name] ?? {}
  const range = requirement.requiredVersion
  const choice = chooseShared(versions, requirement)

  if (choice !== undefined) {
    // Only a singleton runs a copy outside the remote's range.
    if (!satisfies(choice.version, range)) {
      const message = `Remote ${containerName} needs ${name} ${range}, but ${name} ${choice.version} already runs.`
      if (requirement.strictVersion) {
        throw new Error(`${message} Build the remote with a version it accepts, or turn off strictVersion.`)
      }

      console.warn(`nitro-ui-mf: ${message} It runs that copy, because ${name} is a singleton.`)
    }

    choice.shared.loaded = true
    return choice.shared.lib?.()
  }

  if (fallback !== undefined && requirement.version !== undefined) {
    shareOwnCopy(shareScope, name, requirement, requirement.version, fallback)
    return fallback()
  }

  const available = Object.keys(versions)
  if (available.length === 0) {
    throw new Error(`Remote ${containerName} needs ${name}, which the host doesn't share. Add it to the shared list of the host's nitro-ui-mf plugin.`)
  }

  throw new Error(`Remote ${containerName} needs ${name} ${range}, but the host shares ${available.join(', ')}. Build the remote with a version the host shares, or widen its requiredVersion.`)
}
