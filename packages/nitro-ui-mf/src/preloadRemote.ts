import { getInstance } from '@module-federation/runtime'
import { downloadRemote } from './runtimePlugin'

/** A remote to preload, as in Module Federation's `preloadRemote`. */
export interface PreloadRemoteOptions {
  /** The remote's name or alias. */
  nameOrAlias: string
  /** Accepted for compatibility. A NitroUI remote is one bundle, so its exposes always load together. */
  exposes?: string[]
}

/**
 * Downloads remote bundles ahead of time without running them,
 * so a later `loadRemote` doesn't wait for the network.
 *
 * Module Federation's own `preloadRemote` only preloads in browsers.
 */
export async function preloadRemote(remotes: PreloadRemoteOptions[]): Promise<void> {
  const instance = getInstance()
  if (instance === null) {
    throw new Error('Module Federation is not initialized. Add the nitro-ui-mf plugin to the app.json plugins.')
  }

  const downloads = remotes.map((options) => {
    const remote = instance.options.remotes.find((candidate) => {
      return candidate.name === options.nameOrAlias || candidate.alias === options.nameOrAlias
    })

    if (remote === undefined) {
      throw new Error(`No remote named ${options.nameOrAlias} is registered.`)
    }
    if (!('entry' in remote)) {
      throw new Error(`Remote ${remote.name} has no entry URL to preload.`)
    }

    return downloadRemote(remote.name, remote.entry)
  })

  await Promise.all(downloads)
}
