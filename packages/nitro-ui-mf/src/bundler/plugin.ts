import type { BundlerPluginFactory } from 'nitro-ui-bundler'
import { hostPlugins } from './host'
import { remotePlugins } from './remote'
import { federationOptionsSchema } from './shared'

/**
 * Module Federation for NitroUI, configured like Re.Pack's `ModuleFederationPluginV2`.
 *
 * With `exposes`, the build becomes a remote container, which can load its own `remotes` too.
 * Otherwise the app is a host that shares its packages with remotes.
 *
 * @example
 * // app.json of a host
 * { "bundler": { "plugins": [["nitro-ui-mf/plugin", { "name": "host", "remotes": { "mini": "mini@http://localhost:8082/mini.[platform].js" } }]] } }
 *
 * // app.json of a remote
 * { "bundler": { "plugins": [["nitro-ui-mf/plugin", { "name": "mini", "exposes": { "./Greeting": "./src/Greeting.tsx" } }]] } }
 */
const plugin: BundlerPluginFactory = (context, options) => {
  const federation = federationOptionsSchema.parse(options)
  const exposes = Object.keys(federation.exposes).length > 0

  if (!exposes && federation.manifest !== undefined) {
    throw new Error('"manifest" is a remote option. A host lists a remote\'s manifest URL in "remotes".')
  }

  if (exposes && federation.signing !== undefined) {
    throw new Error('"signing" is a host option. Sign a remote after building it, with `nitro-ui-mf sign`.')
  }

  // Remotes load through the host's Module Federation instance, so a remote's plugins would apply to every remote.
  if (exposes && federation.runtimePlugins.length > 0) {
    throw new Error('"runtimePlugins" is a host option. Remotes load through the host\'s Module Federation instance, which runs the host\'s plugins.')
  }

  return exposes ? remotePlugins(federation, context) : hostPlugins(federation, context)
}

export default plugin
