import { iOS, type HybridObject } from 'nitro-modules'
import type { Size } from './Size'

export * from '#nitro/Screen'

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
