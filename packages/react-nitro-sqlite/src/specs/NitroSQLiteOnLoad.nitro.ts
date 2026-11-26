import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/NitroSQLiteOnLoad'

@Android({
  language: 'c++',
  implementation: {
    className: 'HybridNitroSQLiteOnLoad',
    include: '"HybridNitroSQLiteOnLoad.hpp"',
  },
})
@iOS({
  language: 'c++',
  implementation: {
    className: 'HybridNitroSQLiteOnLoad',
    include: '"HybridNitroSQLiteOnLoad.hpp"',
  },
})
export declare class NitroSQLiteOnLoad extends HybridObject {
  protected constructor()

  static init(): void
}
