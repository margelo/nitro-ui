import { build } from 'rolldown'
import { imageAssets } from './imageAssets'

export type BundleMode = 'development' | 'production'

/** Controls a {@linkcode bundle} build and its generated native image resources. */
export interface BundleOptions {
  /** Selects React's build. Defaults to development. */
  mode?: BundleMode
  /** Output directory for the generated .xcassets catalog. Replaced on each build. */
  assetCatalog?: string
  /** Generated Android image inputs for native resource packaging. Replaced on each build. */
  androidAssetsDirectory?: string
}

export function bundle(entry: string, file?: string, options: BundleOptions = {}) {
  const mode = options.mode ?? 'development'
  const assets = imageAssets(entry, { assetCatalog: options.assetCatalog, androidAssetsDirectory: options.androidAssetsDirectory })
  return build({
    input: entry,
    plugins: [assets],
    platform: 'neutral',
    resolve: {
      mainFields: ['module', 'main'],
    },
    transform: {
      // Selects React's development or production build.
      define: {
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
