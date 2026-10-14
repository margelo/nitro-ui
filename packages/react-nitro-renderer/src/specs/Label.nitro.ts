import { iOS } from 'nitro-modules'
import type { View } from './View.nitro'

export * from '#nitro/Label'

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
