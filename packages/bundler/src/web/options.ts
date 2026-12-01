import type { RolldownOptions } from 'rolldown'
import type { BundleMode } from '../bundle'
import { inlinePlatform } from '../inlinePlatform'
import { webAssets, type WebAssetFile } from './assets'
import { webGuard } from './guard'
import { inlineHostComponents } from './inlineHostComponents'
import { webResolve } from './resolve'

/** Rolldown options for a web bundle of {@linkcode entry}. */
export function webBuildOptions(entry: string, mode: BundleMode, files: Map<string, WebAssetFile>, emitAssets: boolean): RolldownOptions {
  return {
    input: entry,
    plugins: mode === 'production'
      ? [webGuard(), inlinePlatform('web'), inlineHostComponents(), webAssets({ files: files, emit: emitAssets })]
      : [webGuard(), inlinePlatform('web'), webAssets({ files: files, emit: emitAssets })],
    platform: 'browser',
    resolve: webResolve,
    transform: {
      define: {
        __DEV__: mode === 'development' ? 'true' : 'false',
        'process.env.NODE_ENV': JSON.stringify(mode),
      },
    },
    onLog(level, log, handler) {
      handler(log.code === 'UNRESOLVED_IMPORT' ? 'error' : level, log)
    },
  }
}
