import type { ModuleFederationRuntimePlugin } from '@module-federation/runtime'
import type { types } from '@module-federation/runtime-core'
import { recordLoadedModule, watchRemote } from './hotReload'
import { containerGlobal, containerProtocol, type ContainerInfo } from './protocol'
import { bundleCode, cacheRanBundle, forgetRemote, remoteSource, removeFailedBundle, takePreparedRemote, type LoadedManifest, type LoadingBundle } from './remoteBundle'
import { readCachedManifest, removeCachedRemote } from './remoteCache'

type NitroContainer = types.RemoteEntryExports & { nitro: ContainerInfo }

// Remotes that `registerRemotes` with `force` is registering in place of a remote with the same name.
const replacements = new WeakSet<object>()

/** A remote's bundle that runs in the host, and whether a module from it loaded yet. */
interface RunningBundle {
  loading: LoadingBundle
  /** The manifest that listed the bundle, when the host lists the remote's manifest. */
  manifest: LoadedManifest | undefined
  started: boolean
}

// The bundle each remote runs, by remote name.
const runningBundles = new Map<string, RunningBundle>()

// The manifest each remote last downloaded, by remote name, which goes into the cache once its bundle runs.
const downloadedManifests = new Map<string, LoadedManifest>()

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

      forgetRemote(remote.name)
      runningBundles.delete(remote.name)
      downloadedManifests.delete(remote.name)

      // A replacement downloads the remote again, also from the same URL.
      if (replacements.has(remote)) {
        replacements.delete(remote)
        void removeCachedRemote(remote.name)
      }

      return args
    },

    async loadEntry({ remoteInfo }) {
      const { name, entry, entryGlobalName } = remoteInfo

      // A development host whose app was built with an older nitro-ui-runtime lacks the global.
      if (typeof __nitroUIEvaluateBundle !== 'function') {
        throw new Error(`Loading remote ${name} needs the nitro-ui-runtime version of this nitro-ui-mf. Rebuild the app.`)
      }

      // A remote listed by its manifest loads the bundle that the manifest names, at the build version it lists.
      const loading = await takePreparedRemote(name, remoteSource(entry, remoteInfo.buildVersion))

      let container: NitroContainer
      try {
        container = runContainer(name, entry, entryGlobalName, bundleCode(loading.bundle))
      } catch (error) {
        await removeFailedBundle(name, loading)
        throw error
      }

      // Module Federation initializes the container and loads a module from it next. The bundle is cached once that works.
      runningBundles.set(name, { loading: loading, manifest: downloadedManifests.get(name), started: false })

      // A remote from `nitro-ui-mf start` reloads when its files change.
      const { hot } = container.nitro
      if (__DEV__ && typeof hot === 'number') {
        watchRemote(name, entry, hot)
      }

      return container
    },

    onLoad(args) {
      const { name } = args.remote

      // Hot reloading loads these modules again when their remote changes.
      if (__DEV__) {
        recordLoadedModule(name, args.id)
      }

      // The first module that loads shows that the bundle works with this host, so it goes into the cache.
      const running = runningBundles.get(name)
      if (running !== undefined && !running.started) {
        running.started = true
        void cacheRanBundle(name, running.loading, running.manifest)
      }
    },

    // A manifest names the container's global, which Module Federation deletes when it replaces the remote,
    // so the host uses its own name for it, as for remotes listed by their bundle's URL.
    loadRemoteSnapshot(args) {
      const { remoteSnapshot, moduleInfo } = args

      // Module Federation runs a manifest's `getPublicPath` as code before the host checks the bundle's signature,
      // and nobody signs manifests. A manifest without `publicPath` gets an empty `getPublicPath`.
      if ('getPublicPath' in remoteSnapshot) {
        throw new Error(`The manifest of remote ${moduleInfo.name} must set publicPath. nitro-ui-mf doesn't run getPublicPath.`)
      }

      if ('globalName' in remoteSnapshot) {
        remoteSnapshot.globalName = containerGlobal(moduleInfo.name)
      }

      return args
    },

    // Keeps each manifest that downloads, to cache it with its bundle, so that the remote still loads offline.
    // Module Federation reports a manifest that it already has as cached, and one that `errorLoadRemote` read as recovered.
    afterLoadManifest(args) {
      const { manifestUrl, manifestJson, moduleInfo } = args
      if (manifestJson === undefined || args.error !== undefined || args.cached === true || args.recovered === true) {
        return
      }

      downloadedManifests.set(moduleInfo.name, { url: manifestUrl, json: manifestJson })
    },

    // Returns nothing, so Module Federation throws the error, unless an offline host recovers a cached manifest.
    async errorLoadRemote(args) {
      const name = args.remote?.name
      if (name === undefined) {
        return
      }

      // A manifest that fails to download, such as offline, is read from the cache, which Module Federation then uses.
      if (args.lifecycle === 'afterResolve' && args.id.includes('.json')) {
        return readCachedManifest(name, args.id)
      }

      // A cached bundle that never started, such as after the host's shared packages changed, downloads again next time.
      // Once a module loaded, a failure belongs to that module, and the bundle stays cached.
      const running = runningBundles.get(name)
      if (running !== undefined && !running.started) {
        await removeFailedBundle(name, running.loading)
      }

      return undefined
    },
  }
}
