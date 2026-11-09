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

  /**
   * Follows the bottom as content grows or the viewport changes size.
   * Dragging pauses following. Releasing within 44 points of the bottom resumes it.
   * Enabling this scrolls to the bottom. Respects Reduce Motion.
   * @default false
   * @platform iOS
   */
  followBottom: boolean
}
