import { Android, iOS, type HybridObject } from 'nitro-core'
import type { KeyValueStore } from './KeyValueStore.nitro'

export * from '#nitro/Storage'

/** Opens persistent stores in the app's private data directory. */
@Android({ language: 'kotlin', implementation: { className: 'HybridStorage' } })
@iOS({ language: 'swift', implementation: { className: 'HybridStorage' } })
export declare class Storage extends HybridObject {
  protected constructor()

  /**
   * Opens a named {@linkcode KeyValueStore} synchronously. Reusing the same ID
   * opens the same data after a runtime reload or app restart.
   * Use a stable ID for each group of values.
   * @throws If the store cannot be opened.
   */
  static open(id: string): KeyValueStore
}
