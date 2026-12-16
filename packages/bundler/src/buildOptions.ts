import type { InputOptions } from 'rolldown'
import type { BundleMode, BundleOptions } from './bundle'
import { inlinePlatform } from './inlinePlatform'
import { nativeAssets } from './nativeAssets'
import { optimizeNitroReexports } from './optimizeNitroReexports'
import { appPlugins } from './plugins'
import { reactCompiler } from './reactCompiler'
import { removeRuntimeImports } from './removeRuntimeImports'
import { shareMemoCache } from './shareMemoCache'
import { widgetSources } from './widgetSources'

// Selects React's development or production build.
function define(mode: BundleMode) {
  return {
    __DEV__: mode === 'development' ? 'true' : 'false',
    'process.env.NODE_ENV': JSON.stringify(mode),
  }
}

/**
 * The dev server emits ESM, where Rolldown keeps `import.meta` as valid syntax.
 * Hermes evaluates that bundle as a script and rejects the syntax, so it has to be replaced here.
 */
export const devServerDefine = {
  ...define('development'),
  // Rolldown rewrites this for Fast Refresh. Mapping it to itself keeps the next entry from replacing it first.
  'import.meta.hot': 'import.meta.hot',
  // The value Rolldown gives it in the IIFE Release bundle.
  'import.meta': '{}',
}

export function buildOptions(entry: string, options: BundleOptions): InputOptions {
  const mode = options.mode ?? 'development'
  const development = mode === 'development'
  const assets = nativeAssets(entry, {
    assetCatalog: options.assetCatalog,
    androidAssetsDirectory: options.androidAssetsDirectory,
    devServer: options.devServerAssets,
  })
  const plugins = options.platform === undefined ? [assets, optimizeNitroReexports()] : [inlinePlatform(options.platform), assets, optimizeNitroReexports()]
  const compiler = options.reactCompiler === false ? [] : [reactCompiler({ development: development })]
  const widgets = options.target === 'widget' ? [] : [widgetSources()]
  const extra = options.extraPlugins ?? []
  return {
    input: entry,
    plugins: [...extra, appPlugins(options.appPlugins, options.platform, mode, options.target), ...widgets, ...plugins, ...compiler, shareMemoCache(), removeRuntimeImports()],
    platform: 'neutral',
    resolve: {
      conditionNames: ['nitro-ui'],
      mainFields: ['module', 'main'],
    },
    transform: {
      define: define(mode),
      jsx: { runtime: 'automatic', development: development, importSource: options.jsxImportSource },
    },
    onLog(level, log, handler) {
      // Rolldown would otherwise turn it into a missing global at runtime.
      handler(log.code === 'UNRESOLVED_IMPORT' ? 'error' : level, log)
    },
  }
}
