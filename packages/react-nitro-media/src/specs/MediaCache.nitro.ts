import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/MediaCache'

/**
 * The shared disk cache for sources with `useCaching`. Android only:
 * on iOS `size` is always `0` and `clear()` does nothing.
 */
@Android({
  language: 'kotlin',
  implementation: { className: 'HybridMediaCache' },
})
@iOS({
  language: 'swift',
  implementation: { className: 'HybridMediaCache' },
})
export declare class MediaCache extends HybridObject {
  public constructor()

  /** The disk space the cache uses, in bytes. The cache keeps at most 512 MB and evicts the least recently used media. */
  readonly size: number
  /** Deletes cached media that no player is reading right now. */
  clear(): void
}
