import { Android, iOS, type HybridObject } from 'nitro-core'
import type { Size } from './Size'

export * from '#nitro/Screen'

@Android({
  language: 'kotlin',
  implementation: { className: 'HybridScreen' },
})
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridScreen',
  },
})
export declare class Screen extends HybridObject {
  readonly size: Size
  readonly displayScale: number
  readonly brightness: number
}
