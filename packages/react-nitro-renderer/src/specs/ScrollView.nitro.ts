import { Android, iOS } from 'nitro-core'
import type { View } from './View.nitro'

export * from '#nitro/ScrollView'

@Android({
  language: 'kotlin',
  implementation: { className: 'HybridScrollView' },
})
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridScrollView',
  },
})
export declare class ScrollView extends View {
  public constructor()

  /** Whether the vertical scroll indicator can be shown. Defaults to true. */
  showsVerticalScrollIndicator: boolean

  /** Whether the horizontal scroll indicator can be shown. Defaults to true. */
  showsHorizontalScrollIndicator: boolean
}
