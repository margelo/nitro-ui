import { iOS, type HybridObject } from 'nitro-modules'
import type { View } from './View.nitro'
import type { Label } from './Label.nitro'

@iOS({
  language: 'swift',
  implementation: {
    module: 'ReactNitroRenderer',
    className: 'HybridUIManager',
  },
})
export declare class UIManager extends HybridObject {
    createView(): View
    createLabel(): Label
}
