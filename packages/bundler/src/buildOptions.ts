import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import type { InputOptions } from 'rolldown'
import type { BundleOptions } from './bundle'
import { inlinePlatform } from './inlinePlatform'
import { nativeAssets } from './nativeAssets'
import { optimizeNitroReexports } from './optimizeNitroReexports'
import { reactCompiler } from './reactCompiler'
import { removeRuntimeImports } from './removeRuntimeImports'

/**
 * The closest tsconfig.json above the entry, outside node_modules. Rolldown otherwise picks one per file
 * and skips any whose `include` leaves the file out, so app files outside `include`, like `Modules/`,
 * could load a tsconfig.json above the app, such as a monorepo's.
 */
export function appTsconfig(entry: string): string | undefined {
  for (let directory = dirname(resolve(entry)); ; directory = dirname(directory)) {
    const file = join(directory, 'tsconfig.json')
    // Published packages can ship a tsconfig.json that extends files they don't publish.
    if (directory.split(/[\\/]/).includes('node_modules') === false && existsSync(file)) return file
    if (dirname(directory) === directory) return undefined
  }
}

export function buildOptions(entry: string, options: BundleOptions): InputOptions {
  const mode = options.mode ?? 'development'
  const assets = nativeAssets(entry, { assetCatalog: options.assetCatalog, androidAssetsDirectory: options.androidAssetsDirectory })
  const plugins = options.platform === undefined ? [assets, optimizeNitroReexports()] : [inlinePlatform(options.platform), assets, optimizeNitroReexports()]
  const compiler = options.reactCompiler === false ? [] : [reactCompiler()]
  return {
    input: entry,
    tsconfig: appTsconfig(entry),
    plugins: [...plugins, ...compiler, removeRuntimeImports()],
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
  }
}
