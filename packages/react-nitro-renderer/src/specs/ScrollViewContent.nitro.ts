import { iOS } from 'nitro-core'
import type { View } from './View.nitro'

export * from '#nitro/ScrollViewContent'

@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridScrollViewContent',
  },
})
export declare class ScrollViewContent extends View {
  public constructor()
}
