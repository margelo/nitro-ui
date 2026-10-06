import { build } from 'rolldown'

export type BundleMode = 'development' | 'release'

export function bundle(entry: string, file?: string, mode: BundleMode = 'development') {
  return build({
    input: entry,
    platform: 'neutral',
    resolve: { mainFields: ['module', 'main'] },
    transform: {
      define: {
        'process.env.NODE_ENV': JSON.stringify(mode === 'release' ? 'production' : 'development'),
        __DEV__: String(mode !== 'release'),
      },
    },
    onwarn(warning, warn) {
      // An unresolved import would otherwise become a missing global at runtime.
      if (warning.code === 'UNRESOLVED_IMPORT') throw new Error(warning.message)
      warn(warning)
    },
    write: Boolean(file),
    output: { file, format: 'iife', name: 'NitroExample' },
  })
}
