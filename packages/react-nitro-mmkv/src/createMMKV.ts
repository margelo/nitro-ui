import type { MMKV } from './MMKV.nitro'
import { MMKVFactory } from './MMKVFactory.nitro'

/** Options for {@linkcode createMMKV}. */
export interface Configuration {
  /** A nonempty ID. Reopening this ID reads the same data. Defaults to `mmkv.default`. */
  id?: string
}

/** Opens an {@linkcode MMKV} store in the app's private data directory. */
export function createMMKV(configuration?: Configuration): MMKV {
  const id = configuration?.id ?? 'mmkv.default'
  return MMKVFactory.create(id)
}
