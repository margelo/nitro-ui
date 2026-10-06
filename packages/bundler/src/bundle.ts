import { build } from 'rolldown'
import { resolve } from 'node:path'

export interface NativeFramework { id: string; modules: string[] }

export type BundleMode = 'development' | 'release'

export function bundle(entry: string, file?: string, mode: BundleMode = 'development', nativeFramework?: NativeFramework) {
  return build({
    cwd: resolve(import.meta.dirname, '../../..'),
    input: resolve(entry),
    external: nativeFramework?.modules,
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
    output: {
      file: file ? resolve(file) : undefined, format: 'iife', name: 'NitroExample',
      globals: nativeFramework ? Object.fromEntries(nativeFramework.modules.map(id => [id, `__nitroFramework.modules[${JSON.stringify(id)}]`])) : undefined,
      banner: nativeFramework ? `if (globalThis.__nitroFramework?.id !== ${JSON.stringify(nativeFramework.id)}) throw Error('Native framework mismatch: rebuild the app and its bundle together');` : undefined,
    },
  })
}
