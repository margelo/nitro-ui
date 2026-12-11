import { Android, iOS } from 'nitro-core'
import type { ScrollEvent } from './ScrollEvent'
import type { View } from './View.nitro'

export * from '#nitro/ScrollView'

/**
 * How iOS adds safe-area insets to the scrollable area, matching `UIScrollView.ContentInsetAdjustmentBehavior`.
 * - `automatic`: Like `scrollableAxes`, but also adjusts the top and bottom inside a navigation controller.
 * - `scrollableAxes`: Adjusts the edges of axes that scroll.
 * - `never`: Never adjusts the insets.
 * - `always`: Always includes the safe-area insets.
 */
export type ContentInsetAdjustmentBehavior = 'automatic' | 'scrollableAxes' | 'never' | 'always'

export interface ScrollToOptions {
  /** Horizontal offset in logical units. Omit to keep the current horizontal offset. */
  x?: number
  /** Vertical offset in logical units. Omit to keep the current vertical offset. */
  y?: number
  /** Whether to animate the scroll. Defaults to false. */
  animated?: boolean
}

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

  /** Whether the vertical scroll indicator can be shown. Defaults to true. */
  showsVerticalScrollIndicator: boolean

  /** Whether the horizontal scroll indicator can be shown. Defaults to true. */
  showsHorizontalScrollIndicator: boolean

  /** How iOS adds safe-area insets to the scrollable area. Defaults to `automatic`. Android ignores it. */
  contentInsetAdjustmentBehavior: ContentInsetAdjustmentBehavior

  /**
   * Lets this view scroll before a scrolling parent, such as a modal sheet, takes over the drag.
   * Android only. iOS ignores it.
   * @default false
   */
  isNestedScrollingEnabled?: boolean

  /** Scrolls to the supplied offsets, clamped to the scrollable range. */
  scrollTo(options: ScrollToOptions): void
}
