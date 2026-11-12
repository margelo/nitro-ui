import { Android, iOS, type HybridObject } from 'nitro-core'
import type { MMKV } from './MMKV.nitro'

export * from '#nitro/MMKVFactory'

@Android({ language: 'kotlin', implementation: { className: 'HybridMMKVFactory' } })
@iOS({ language: 'swift', implementation: { className: 'HybridMMKVFactory' } })
export declare class MMKVFactory extends HybridObject {
  protected constructor()

  static create(id: string): MMKV
}
