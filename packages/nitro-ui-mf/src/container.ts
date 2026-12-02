import type { types } from '@module-federation/runtime-core'
import { containerGlobal, containerProtocol, type ContainerInfo } from './protocol'

type ShareScope = types.ShareScopeMap[string]

/** The modules a remote exposes, keyed by request such as `./Greeting`. */
export type ExposedModules = Readonly<Record<string, () => Promise<unknown>>>

// Set by the host when it initializes the container, before any exposed module runs.
let shareScope: ShareScope | undefined

/**
 * Publishes this bundle as the Module Federation container of the remote `name`.
 *
 * The nitro-ui-mf plugin generates the call from `exposes` in the remote's app.json.
 * The bundler inlines each `import()`, so an exposed module runs when a host first requests it.
 */
export function exposeContainer(name: string, modules: ExposedModules): void {
  const entries = Object.entries(modules)
  const loaders = new Map(entries)
  const info: ContainerInfo = { protocol: containerProtocol, development: __DEV__ }

  const container = {
    nitro: info,

    init(scope: ShareScope) {
      shareScope = scope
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

/** Called by the modules that nitro-ui-mf puts in place of shared packages in a remote. */
export function sharedModule(name: string, version: string): unknown {
  if (shareScope === undefined) {
    throw new Error(`The host has not initialized this remote, so it cannot provide ${name}. Load the remote with loadRemote.`)
  }

  const versions = shareScope[name]
  const shared = versions?.[version]

  if (shared === undefined) {
    const available = versions === undefined ? [] : Object.keys(versions)
    if (available.length === 0) {
      throw new Error(`The host does not share ${name}. Add it to the shared list of the host's nitro-ui-mf plugin.`)
    }
    throw new Error(`This remote was built with ${name} ${version}, but the host shares ${available.join(', ')}. Build the remote with the host's version.`)
  }

  if (shared.lib === undefined) {
    throw new Error(`The host shares ${name} ${version} without a loaded module.`)
  }

  const module: unknown = shared.lib()
  return module
}
