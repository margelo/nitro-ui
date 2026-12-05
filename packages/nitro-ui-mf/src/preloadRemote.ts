import { getInstance } from '@module-federation/runtime'
import type { types } from '@module-federation/runtime-core'
import { prepareRemote, remoteSource, type RemoteSource } from './remoteBundle'

type ModuleFederation = NonNullable<ReturnType<typeof getInstance>>

/** Finds where a remote's bundle comes from, and reads the remote's manifest first when the host lists one. */
async function bundleSource(instance: ModuleFederation, remote: types.Remote, entry: string): Promise<RemoteSource> {
  if (!entry.includes('.json')) {
    return remoteSource(entry)
  }

  // Module Federation turns the manifest into a snapshot, which names the bundle relative to its public path.
  const { remoteSnapshot } = await instance.snapshotHandler.loadRemoteSnapshotInfo({ moduleInfo: remote })
  if (!('publicPath' in remoteSnapshot)) {
    throw new Error(`The manifest of remote ${remote.name} doesn't set publicPath.`)
  }

  const url = `${remoteSnapshot.publicPath}${remoteSnapshot.remoteEntry}`
  return remoteSource(url, remoteSnapshot.buildVersion)
}

/** A remote to preload, as in Module Federation's `preloadRemote`. */
export interface PreloadRemoteOptions {
  /** The remote's name or alias. */
  nameOrAlias: string
  /** Accepted for compatibility. A NitroUI remote is one bundle, so its exposes always load together. */
  exposes?: string[]
}

/**
 * Loads and checks remote bundles ahead of time without running them,
 * so a later `loadRemote` doesn't wait for the network. Release builds read a cached bundle instead of downloading it.
 * A remote that already runs needs no preloading, so it is skipped.
 *
 * Module Federation's own `preloadRemote` only preloads in browsers.
 */
export async function preloadRemote(remotes: PreloadRemoteOptions[]): Promise<void> {
  const instance = getInstance()
  if (instance === null) {
    throw new Error('Module Federation is not initialized. Add the nitro-ui-mf plugin to the app.json plugins.')
  }

  const downloads = remotes.map(async (options) => {
    const remote = instance.options.remotes.find((candidate) => {
      return candidate.name === options.nameOrAlias || candidate.alias === options.nameOrAlias
    })

    if (remote === undefined) {
      throw new Error(`No remote named ${options.nameOrAlias} is registered.`)
    }

    if (!('entry' in remote)) {
      throw new Error(`Remote ${remote.name} has no entry URL to preload.`)
    }

    // Module Federation doesn't load a running remote's bundle again, so a preloaded copy would stay in memory.
    // It lists a remote before its bundle loads, and keeps one that failed to load, so only a container means it runs.
    const running = instance.moduleCache.get(remote.name)?.remoteEntryExports !== undefined
    if (running) {
      return
    }

    const source = await bundleSource(instance, remote, remote.entry)
    await prepareRemote(remote.name, source)
  })

  await Promise.all(downloads)
}
