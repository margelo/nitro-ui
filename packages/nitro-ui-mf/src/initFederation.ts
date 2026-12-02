import { init } from '@module-federation/runtime'
import { nitroUIRuntimePlugin } from './runtimePlugin'

/** A remote that the host's app.json lists. `[platform]` in its entry becomes `ios` or `android`. */
interface ConfiguredRemote {
  name: string
  alias?: string
  entry: string
}

/** A package the host bundled and shares with remotes. */
interface SharedPackage {
  version: string
  module: unknown
}

/**
 * Called by the module that the nitro-ui-mf plugin adds to the start of the host app's entry.
 * @param platform `Platform.OS` from the app's nitro-ui-core.
 */
export function initFederation(
  name: string,
  remotes: ConfiguredRemote[],
  shared: Readonly<Record<string, SharedPackage>>,
  platform: string,
): void {
  const platformRemotes = remotes.map((remote) => {
    const entry = remote.entry.split('[platform]').join(platform)
    return { ...remote, entry: entry }
  })

  // Remotes can't bring their own copies, so the host's copy is the only one.
  const sharedEntries = Object.entries(shared).map(([packageName, provided]) => {
    const share = {
      version: provided.version,
      lib: () => provided.module,
      shareConfig: { singleton: true, requiredVersion: provided.version },
    }
    return [packageName, share] as const
  })

  init({
    name: name,
    remotes: platformRemotes,
    shared: Object.fromEntries(sharedEntries),
    plugins: [nitroUIRuntimePlugin()],
  })
}
