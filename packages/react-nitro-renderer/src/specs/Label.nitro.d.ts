import { iOS } from 'nitro-modules'
import type { View } from './View.nitro'

@iOS({
  language: 'swift',
  implementation: {
    module: 'ReactNitroRenderer',
    className: 'HybridLabel',
  },
})
export declare class Label extends View {
  text?: string
}
