import type { RolldownOptions } from 'rolldown'
import type { BundleOptions } from './bundle'
import { envDefines } from './env'
import { inlinePlatform } from './inlinePlatform'
import { nativeAssets } from './nativeAssets'
import { optimizeNitroReexports } from './optimizeNitroReexports'
import { removeRuntimeImports } from './removeRuntimeImports'

/** `appEnvironment: false` leaves out the app's `.env` values, for framework bundles such as the dev client. */
export function buildOptions(entry: string, options: BundleOptions, appEnvironment = true): RolldownOptions {
  const mode = options.mode ?? 'development'
  const assets = nativeAssets(entry, { assetCatalog: options.assetCatalog, androidAssetsDirectory: options.androidAssetsDirectory })
  const plugins = options.platform === undefined ? [assets, optimizeNitroReexports()] : [inlinePlatform(options.platform), assets, optimizeNitroReexports()]
  return {
    input: entry,
    plugins: [...plugins, removeRuntimeImports()],
    platform: 'neutral',
    resolve: {
      mainFields: ['module', 'main'],
    },
    transform: {
      // Selects React's development or production build, and inlines the app's public environment.
      define: {
        ...(appEnvironment ? envDefines(entry, mode, options.envFile) : {}),
        __DEV__: mode === 'development' ? 'true' : 'false',
        'process.env.NODE_ENV': JSON.stringify(mode),
      },
    },
    onLog(level, log, handler) {
      // Rolldown would otherwise turn it into a missing global at runtime.
      handler(log.code === 'UNRESOLVED_IMPORT' ? 'error' : level, log)
    },
  }
}
