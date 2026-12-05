import { init, type ModuleFederationRuntimePlugin } from '@module-federation/runtime'
import { configureSigning, type SigningOptions } from './remoteBundle'
import { nitroUIRuntimePlugin } from './runtimePlugin'

/** A Module Federation runtime plugin that the host's app.json lists. */
interface RuntimePluginModule {
  specifier: string
  /** The module's default export, which returns the plugin. */
  create: unknown
  options: Readonly<Record<string, unknown>> | undefined
}

type RuntimePluginFactory = (options: RuntimePluginModule['options']) => ModuleFederationRuntimePlugin

function isPluginFactory(value: unknown): value is RuntimePluginFactory {
  return typeof value === 'function'
}

/** Finds the function that returns the plugin, as Module Federation's `runtimePlugins` do. */
function pluginFactory(value: unknown): RuntimePluginFactory | undefined {
  if (isPluginFactory(value)) {
    return value
  }

  // A CommonJS package compiled from `export default` arrives as its exports object.
  if (typeof value === 'object' && value !== null && 'default' in value && isPluginFactory(value.default)) {
    return value.default
  }

  return undefined
}

/** Creates a plugin by calling the module's default export with its options. */
function createRuntimePlugin(module: RuntimePluginModule): ModuleFederationRuntimePlugin {
  const create = pluginFactory(module.create)
  if (create === undefined) {
    throw new Error(`The runtime plugin ${module.specifier} must export a function by default that returns the plugin.`)
  }

  return create(module.options)
}

/** Module Federation keeps only the first plugin with a name, so a development build warns about the others. */
function warnAboutDuplicateNames(plugins: ModuleFederationRuntimePlugin[]): void {
  const names = new Set<string>()
  for (const plugin of plugins) {
    if (names.has(plugin.name)) {
      console.warn(`nitro-ui-mf: Module Federation ignores the runtime plugin ${plugin.name}, because another plugin has that name.`)
    }

    names.add(plugin.name)
  }
}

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
  runtimePlugins: RuntimePluginModule[]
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

  // nitro-ui-mf's plugin comes first, so the host's plugins see remotes that it loaded, and can replace its results.
  const hostPlugins = setup.runtimePlugins.map(createRuntimePlugin)
  const plugins = [nitroUIRuntimePlugin({ platform: setup.platform }), ...hostPlugins]
  if (__DEV__) {
    warnAboutDuplicateNames(plugins)
  }

  init({
    name: setup.name,
    remotes: setup.remotes,
    shared: Object.fromEntries(sharedEntries),
    plugins: plugins,
  })
}
