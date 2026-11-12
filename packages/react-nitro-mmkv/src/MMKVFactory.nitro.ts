import { Android, iOS, type HybridObject } from 'nitro-core'
import type { MMKV } from './MMKV.nitro'

export * from '#nitro/MMKVFactory'

@Android({
  language: 'c++',
  implementation: {
    className: 'HybridMMKVFactory',
    include: '<NitroStorage/HybridMMKVFactory.hpp>',
  },
})
@iOS({
  language: 'c++',
  implementation: {
    className: 'HybridMMKVFactory',
    include: '<NitroStorage/HybridMMKVFactory.hpp>',
  },
})
export declare class MMKVFactory extends HybridObject {
  protected constructor()

  static create(id: string): MMKV
}
