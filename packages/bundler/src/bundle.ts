import { build } from 'rolldown'

export type BundleMode = 'development' | 'production'

export function bundle(entry: string, file?: string, mode: BundleMode = 'development') {
  return build({
    input: entry,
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
