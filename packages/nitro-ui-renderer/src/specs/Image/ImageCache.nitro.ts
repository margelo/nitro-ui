import { Android, iOS, type HybridObject } from 'nitro-core'

import type { ImageLoader, RemoteImage } from './ImageLoader.nitro'

export * from '#nitro/ImageCache'

export interface ImageCacheConfig {
  /**
   * The disk cache's size limit. Past it, the least recently used files go first.
   * @default 256 MiB
   */
  maxDiskBytes?: number
  /**
   * The memory cache's limit, in bytes of decoded pixels. Images on screen are also held by
   * their views, outside this limit.
   * @default 100 MB on iOS, an eighth of the app's heap (at most 100 MB) on Android
   */
  maxMemoryBytes?: number
  /**
   * How many {@linkcode RemoteImage} downloads run at once. The rest wait in order.
   * @default 12 on iOS, one per CPU core up to 8 on Android
   */
  maxConcurrentDownloads?: number
}

/**
 * The cache shared by every {@linkcode ImageLoader} created with a `cacheKey`, and the queue
 * its {@linkcode RemoteImage} downloads run in.
 */
@Android({ language: 'kotlin', implementation: { className: 'HybridImageCache' } })
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridImageCache',
  },
})
export declare class ImageCache extends HybridObject {
  /** Updates the cache budgets and maximum number of concurrent downloads. */
  static configure(config: ImageCacheConfig): void
  /** Drops every decoded image the cache holds. Images on screen stay. */
  static clearMemory(): void
  /** Deletes every cached file. Downloads in flight when it runs don't keep theirs. */
  static clearDisk(): Promise<void>
}
