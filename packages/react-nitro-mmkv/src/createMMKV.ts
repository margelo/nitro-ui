import { MMKV, type Configuration } from './MMKV.nitro'

/** Opens an {@linkcode MMKV} store in the app's private data directory. */
export function createMMKV(configuration?: Configuration): MMKV {
  return new MMKV({ id: configuration?.id ?? undefined })
}
