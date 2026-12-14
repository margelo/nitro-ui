import { Android, iOS } from 'nitro-core'
import type { EdgeInsets } from './EdgeInsets'
import type { ScrollEvent } from './ScrollEvent'
import type { View } from './View.nitro'

export * from '#nitro/ListView'

/** Metadata for {@linkcode ListView.applySnapshot}. Item payloads stay in JavaScript. */
export interface ListItemDescriptor {
  id: string
  type: string
  version: number
  width?: number
  height?: number
}

@Android({
  language: 'kotlin',
  implementation: { className: 'HybridListView' },
})
@iOS({
  language: 'swift',
  implementation: { className: 'HybridListView' },
})
export declare class ListView extends View {
  /** iOS coalesces layout and snapshot updates into one microtask after the current JS turn. */
  public constructor(queueMicrotask: (apply: () => void) => void)

  setOnScroll(callback: ((event: ScrollEvent) => void) | undefined): void

  /** Sets the scrolling axis before the first snapshot is applied. */
  setHorizontal(horizontal: boolean): void

  /** Configures the vertical pull gesture and its native indicator. */
  setRefreshControl(onRefresh: () => void, refreshing: boolean, offset: number, tint: number | undefined): void
  clearRefreshControl(): void

  setEstimatedItemSize(size: number | undefined): void

  /** Aligns the snapshot identifier inside the padded viewport until the user drags. Defaults to its leading edge. */
  setAnchorItemId(id: string | undefined, alignment?: number): void

  /** Sets scrollable space inside the list in points. Each edge must be finite and non-negative. */
  setContentPadding(padding: EdgeInsets): void

  /** Whether the vertical scroll indicator can be shown. Defaults to true. */
  showsVerticalScrollIndicator: boolean

  /** Whether the horizontal scroll indicator can be shown. Defaults to true. */
  showsHorizontalScrollIndicator: boolean

  /**
   * Reports once when the scroll position comes within `threshold` viewport lengths of the first row, with the
   * distance to it in points. Reports again after the position has left the threshold or the row count has changed.
   * Passing `undefined` stops observing. The threshold must be finite and non-negative.
   */
  setOnStartReached(threshold: number, callback: ((distance: number) => void) | undefined): void

  /**
   * Reports once when the scroll position comes within `threshold` viewport lengths of the last row, with the
   * distance to it in points. Content shorter than the viewport is at its end. Reports again after the position
   * has left the threshold or the row count has changed. Passing `undefined` stops observing.
   * The threshold must be finite and non-negative.
   */
  setOnEndReached(threshold: number, callback: ((distance: number) => void) | undefined): void

  /**
   * Pins a copy of each of these snapshot identifiers to the top edge of a vertical list while it is the last
   * one scrolled past. The next one pushes it out. Identifiers outside the snapshot are ignored.
   */
  setStickyItemIds(ids: string[]): void

  /** Applies an ordered snapshot after the current React commit has finished. */
  applySnapshot(
    items: ListItemDescriptor[],
    animated: boolean,
    renderer: (cellId: number, container: View, itemId: string, index: number) => void,
    onApplied: () => void,
  ): void

  /** Disconnects the borrowed data source and releases its renderer callbacks. */
  clearDataSource(): void
}
