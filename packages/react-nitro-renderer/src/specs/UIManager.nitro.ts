import { iOS, type HybridObject } from 'nitro-modules'
import type { View } from './View.nitro'
import type { Label } from './Label.nitro'
import type { ScrollView } from './ScrollView.nitro'
import type { ScrollViewContent } from './ScrollViewContent.nitro'

export * from '#nitro/UIManager'

@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridUIManager',
  },
})
export declare class UIManager extends HybridObject {
  public constructor()

  createView(): View
  createLabel(): Label
  createScrollView(): ScrollView
  createScrollViewContent(): ScrollViewContent
}
