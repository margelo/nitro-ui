import { Android, iOS } from 'nitro-core'
import type { ScrollEvent } from './ScrollEvent'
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

  setOnScroll(callback: ((event: ScrollEvent) => void) | undefined): void
}
