import { iOS } from 'nitro-modules'
import type { View } from './View.nitro'

export * from '#nitro/ScrollView'

@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridScrollView',
  },
})
export declare class ScrollView extends View {
  public constructor()
}
