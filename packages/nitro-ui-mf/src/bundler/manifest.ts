import { containerGlobal } from '../protocol'
import type { ConfiguredRemote } from './importRemotes'

/** A shared package as a remote's manifest lists it. */
export interface ManifestSharedPackage {
  specifier: string
  version: string
  singleton: boolean
  requiredVersion: string
}

/** What a remote's build knows for its manifest. */
export interface ManifestOptions {
  name: string
  /** The bundle's file name, which hosts load from the manifest's directory. */
  remoteEntry: string
  /** Changes whenever the bundle's code changes. */
  buildVersion: string
  pluginVersion: string
  exposes: Record<string, string>
  shared: ManifestSharedPackage[]
  remotes: ConfiguredRemote[]
}

// A NitroUI remote is one bundle, so its modules and shared packages have no separate files.
function emptyAssets() {
  return {
    js: { sync: [], async: [] },
    css: { sync: [], async: [] },
  }
}

/**
 * Builds a Module Federation manifest, `mf-manifest.json`, which hosts can list instead of the bundle's URL.
 * Its `publicPath` is `auto`, so hosts load the bundle from the manifest's directory.
 */
export function federationManifest(options: ManifestOptions) {
  const { name } = options

  const exposes = Object.keys(options.exposes).map((request) => {
    const path = request.startsWith('./') ? request : `./${request}`
    const exposeName = path.slice(2)
    return {
      id: `${name}:${exposeName}`,
      name: exposeName,
      path: path,
      assets: emptyAssets(),
      requiredShared: [],
    }
  })

  // The build reaches shared packages in no fixed order, so the manifest sorts them.
  const sorted = [...options.shared].sort((left, right) => left.specifier.localeCompare(right.specifier))
  const shared = sorted.map((entry) => {
    return {
      id: `${name}:${entry.specifier}`,
      name: entry.specifier,
      version: entry.version,
      singleton: entry.singleton,
      requiredVersion: entry.requiredVersion,
      hash: '',
      assets: emptyAssets(),
    }
  })

  const remotes = options.remotes.map((remote) => {
    return {
      federationContainerName: remote.name,
      moduleName: '*',
      alias: remote.alias ?? remote.name,
      entry: remote.entry,
    }
  })

  return {
    id: name,
    name: name,
    metaData: {
      name: name,
      type: 'app',
      buildInfo: { buildVersion: options.buildVersion, buildName: name },
      remoteEntry: { name: options.remoteEntry, path: '', type: 'global' },
      types: { path: '', name: '', zip: '', api: '' },
      globalName: containerGlobal(name),
      pluginVersion: options.pluginVersion,
      publicPath: 'auto',
    },
    shared: shared,
    remotes: remotes,
    exposes: exposes,
  }
}
