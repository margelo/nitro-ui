import { Android, iOS } from 'nitro-core'
import type { View } from './View.nitro'

export * from '#nitro/Label'

@Android({
  language: 'kotlin',
  implementation: { className: 'HybridLabel' },
})
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridLabel',
  },
})
export declare class Label extends View {
  public constructor()

  text?: string
}
