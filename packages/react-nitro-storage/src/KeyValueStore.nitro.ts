import { Android, iOS, type HybridObject } from 'nitro-core'
import type { Storage } from './Storage.nitro'

export * from '#nitro/KeyValueStore'

/**
 * Synchronous string storage opened through {@linkcode Storage.open}.
 * Use it for small values such as settings and cached data. Data is stored
 * unencrypted in the app sandbox. Keys must be nonempty strings.
 */
@Android({ language: 'kotlin', implementation: { className: 'HybridKeyValueStore' } })
@iOS({ language: 'swift', implementation: { className: 'HybridKeyValueStore' } })
export declare class KeyValueStore extends HybridObject {
  protected constructor()

  /** Returns the stored string, or `undefined` if the key is absent. */
  getString(key: string): string | undefined

  /** Stores a string, replacing the previous value. Throws if the write fails. */
  setString(key: string, value: string): void

  /** Removes the value for a key. A missing key requires no action. */
  remove(key: string): void
}
