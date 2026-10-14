import { iOS, type HybridObject } from 'nitro-modules'
import type { View } from './View.nitro'

export * from '#nitro/UIManager'

@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridUIManager',
  },
})
export declare class UIManager extends HybridObject {
  static createView(): View
}
