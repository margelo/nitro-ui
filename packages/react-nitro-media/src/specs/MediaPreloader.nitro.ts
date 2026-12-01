import { Android, iOS, type HybridObject } from 'nitro-core'
import type { MediaSource } from './MediaSource'

export * from '#nitro/MediaPreloader'

/**
 * Loads the start of sources before any player plays them, so a player that
 * later loads the same source can start right away. Use it to warm up the next
 * items of a feed.
 *
 * A player uses preloaded data when its source has the same `uri`, `headers`
 * and `contentType` as the preloaded one.
 *
 * On iOS each preload loads through its own hidden `AVPlayer`, so keep the
 * number of active preloads small, around 3. A player that takes a preload
 * reuses its loaded asset, which skips fetching the playlist or file header.
 * AVFoundation cannot move buffered media between players, so the player
 * still buffers the first seconds itself.
 *
 * On Android a Media3 preload manager loads the first `seconds` into memory,
 * and the player plays from that data.
 */
@Android({
  language: 'kotlin',
  implementation: { className: 'HybridMediaPreloader' },
})
@iOS({
  language: 'swift',
  implementation: { className: 'HybridMediaPreloader' },
})
export declare class MediaPreloader extends HybridObject {
  public constructor()

  /**
   * Starts loading the first `seconds` of `source`. Does nothing if this
   * preloader is already preloading it.
   * @param seconds Defaults to `5`.
   */
  preload(source: MediaSource, seconds?: number): void
  /** Stops preloading `source` and frees what was loaded, unless a player already took it. */
  cancel(source: MediaSource): void
  /** Cancels every preload started by this preloader. */
  cancelAll(): void
  /** Whether `source` finished loading the requested range and no player has taken it yet. */
  isPreloaded(source: MediaSource): boolean
}
