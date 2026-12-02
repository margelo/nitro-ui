import type { ModuleFederationRuntimePlugin } from '@module-federation/runtime'
import type { types } from '@module-federation/runtime-core'
import { recordLoadedModule, watchRemote } from './hotReload'
import { containerGlobal, containerProtocol, type ContainerInfo } from './protocol'
import { forgetPreparedRemote, takePreparedRemote } from './remoteBundle'
import { removeCachedBundle } from './remoteCache'

type NitroContainer = types.RemoteEntryExports & { nitro: ContainerInfo }

// Remotes that `registerRemotes` with `force` is registering in place of a remote with the same name.
const replacements = new WeakSet<object>()

function buildName(development: boolean) {
  return development ? 'development' : 'production'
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

/** Runs a remote's bundle and returns the container that it publishes. */
function runContainer(name: string, entry: string, entryGlobalName: string, code: ArrayBuffer): NitroContainer {
  // A container from an earlier version of the remote must not pass for this one.
  Reflect.deleteProperty(globalThis, entryGlobalName)

  // Runs JavaScript source or Hermes bytecode, which `nitro-ui bundle --release` builds.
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

      if (origin.options.remotes.some((registered) => registered.name === remote.name)) {
        replacements.add(remote)
      }

      return args
    },

    // Runs only when Module Federation registers the remote, unlike `beforeRegisterRemote`,
    // so `registerRemotes` without `force` for a registered remote keeps its preloaded and cached bundle.
    registerRemote(args) {
      const { remote } = args

      if ('entry' in remote) {
        forgetPreparedRemote(remote.entry)
      }

      // A replacement downloads the remote again, also from the same URL.
      if (replacements.has(remote)) {
        replacements.delete(remote)
        void removeCachedBundle(remote.name)
      }

      return args
    },

    async loadEntry({ remoteInfo }) {
      const { name, entry, entryGlobalName } = remoteInfo

      // A development host whose app was built with an older nitro-ui-runtime lacks the global.
      if (typeof __nitroUIEvaluateBundle !== 'function') {
        throw new Error(`Loading remote ${name} needs the nitro-ui-runtime version of this nitro-ui-mf. Rebuild the app.`)
      }

      const bundle = await takePreparedRemote(name, entry)

      let container: NitroContainer
      try {
        container = runContainer(name, entry, entryGlobalName, bundle.code)
      } catch (error) {
        // A cached bundle that fails to run would fail on every launch, so the next load downloads the remote again.
        await removeCachedBundle(name)
        throw error
      }

      // A remote from `nitro-ui-mf start` reloads when its files change.
      const { hot } = container.nitro
      if (__DEV__ && typeof hot === 'number') {
        watchRemote(name, entry, hot)
      }

      return container
    },

    // Hot reloading loads these modules again when their remote changes.
    onLoad(args) {
      if (__DEV__) {
        recordLoadedModule(args.remote.name, args.id)
      }
    },
  }
}
