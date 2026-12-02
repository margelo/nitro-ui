import type { BundlerPluginFactory } from 'nitro-ui-bundler'
import { hostPlugins } from './host'
import { remotePlugins } from './remote'
import { federationOptionsSchema } from './shared'

/**
 * Module Federation for NitroUI, configured like Re.Pack's `ModuleFederationPluginV2`.
 *
 * With `exposes`, the build becomes a remote container.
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
  const remotes = Object.keys(federation.remotes).length > 0

  if (exposes && remotes) {
    throw new Error('nitro-ui-mf does not support remotes that load other remotes yet. Set either "exposes" or "remotes".')
  }

  if (exposes && federation.signing !== undefined) {
    throw new Error('"signing" is a host option. Sign a remote after building it, with `nitro-ui-mf sign`.')
  }

  return exposes ? remotePlugins(federation, context) : hostPlugins(federation, context)
}

export default plugin
