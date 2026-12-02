import { init } from '@module-federation/runtime'
import { configureSigning, type SigningOptions } from './remoteBundle'
import { nitroUIRuntimePlugin } from './runtimePlugin'

/** A remote that the host's app.json lists. The runtime plugin replaces `[platform]` in its entry. */
interface ConfiguredRemote {
  name: string
  alias?: string
  entry: string
}

/** A package the host bundled and shares with remotes. */
interface SharedPackage {
  version: string
  module: unknown
  singleton: boolean
}

/** What the nitro-ui-mf plugin generates from the host's app.json. */
interface FederationSetup {
  name: string
  remotes: ConfiguredRemote[]
  shared: Readonly<Record<string, SharedPackage>>
  /** `Platform.OS` from the app's nitro-ui-core. */
  platform: string
  signing: SigningOptions | undefined
}

/** Called by the module that the nitro-ui-mf plugin adds to the start of the host app's entry. */
export function initFederation(setup: FederationSetup): void {
  configureSigning(setup.signing)

  // The host's copies already run, so a remote prefers them, and a singleton always runs them.
  const sharedEntries = Object.entries(setup.shared).map(([packageName, provided]) => {
    const share = {
      version: provided.version,
      lib: () => provided.module,
      loaded: true,
      shareConfig: { singleton: provided.singleton, requiredVersion: provided.version },
    }
    return [packageName, share] as const
  })

  init({
    name: setup.name,
    remotes: setup.remotes,
    shared: Object.fromEntries(sharedEntries),
    plugins: [nitroUIRuntimePlugin({ platform: setup.platform })],
  })
}
