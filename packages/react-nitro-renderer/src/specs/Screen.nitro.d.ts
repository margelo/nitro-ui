import { iOS, type HybridObject } from 'nitro-modules'
import type { Size } from './Size'

@iOS({ language: 'swift', allowMultipleImplementations: true })
export declare class Screen extends HybridObject {
  readonly size: Size
  readonly displayScale: number
  readonly brightness: number
}
