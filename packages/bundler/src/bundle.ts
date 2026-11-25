import { resolve } from 'node:path'
import { build } from 'rolldown'
import { inlinePlatform, type BundlePlatform } from './inlinePlatform'
import { nativeAssets } from './nativeAssets'
import { optimizeNitroReexports } from './optimizeNitroReexports'

export type BundleMode = 'development' | 'production'

/** Controls a {@linkcode bundle} build and its generated native resources. */
export interface BundleOptions {
  /** Selects React's build. Defaults to development. */
  mode?: BundleMode
  /** Output directory for the generated .xcassets catalog. Replaced on each build. */
  assetCatalog?: string
  /** Generated Android inputs for native resource packaging. Replaced on each build. */
  androidAssetsDirectory?: string
  /** Keeps only this platform's values from `Platform.select` calls. */
  platform?: BundlePlatform
}

// The dev server sends this before the app bundle.
export function bundleDevClient(file?: string) {
  return bundle(resolve(import.meta.dir, 'client/index.ts'), file)
}

export function bundle(entry: string, file?: string, options: BundleOptions = {}) {
  const mode = options.mode ?? 'development'
  const assets = nativeAssets(entry, { assetCatalog: options.assetCatalog, androidAssetsDirectory: options.androidAssetsDirectory })
  const plugins = options.platform === undefined ? [assets] : [inlinePlatform(options.platform), assets]
  if (mode === 'production') plugins.push(optimizeNitroReexports())
  return build({
    input: entry,
    plugins: plugins,
    platform: 'neutral',
    resolve: {
      mainFields: ['module', 'main'],
    },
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
    write: Boolean(file),
    output: {
      file,
      format: 'iife',
      name: 'NitroExample',
    },
  })
}
