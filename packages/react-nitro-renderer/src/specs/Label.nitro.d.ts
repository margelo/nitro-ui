import { iOS, type HybridObject } from 'nitro-modules'
import type { View } from './View.nitro'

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
