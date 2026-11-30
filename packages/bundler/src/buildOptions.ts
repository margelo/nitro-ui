import type { RolldownOptions } from 'rolldown'
import type { BundleOptions } from './bundle'
import { inlinePlatform } from './inlinePlatform'
import { nativeAssets } from './nativeAssets'
import { nativeCrypto } from './nativeCrypto'
import { optimizeNitroReexports } from './optimizeNitroReexports'
import { removeRuntimeImports } from './removeRuntimeImports'

export const packageResolution = {
  conditionNames: ['source'],
  mainFields: ['module', 'main'],
}

export function buildOptions(entry: string, options: BundleOptions): RolldownOptions {
  const mode = options.mode ?? 'development'
  const assets = nativeAssets(entry, { assetCatalog: options.assetCatalog, androidAssetsDirectory: options.androidAssetsDirectory })
  const plugins = options.platform === undefined ? [assets, optimizeNitroReexports()] : [inlinePlatform(options.platform), assets, optimizeNitroReexports()]
  return {
    input: entry,
    plugins: [nativeCrypto(entry), ...plugins, removeRuntimeImports()],
    platform: 'neutral',
    resolve: packageResolution,
    transform: {
      // Selects React's development or production build.
      define: {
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
