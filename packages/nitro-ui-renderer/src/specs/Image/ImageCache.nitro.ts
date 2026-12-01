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
  /**
   * How many of those may be {@linkcode ImageCache.prefetch} downloads. A prefetch only takes a
   * slot no image on screen is waiting for.
   * @default 4
   */
  maxConcurrentPrefetches?: number
}

/** A {@linkcode RemoteImage} with the key it is cached under. */
export interface CachedRemoteImage extends RemoteImage {
  /** Includes every part of the content identity, including account and revision. */
  cacheKey: string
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
  /**
   * Downloads `images` to the disk cache, in order, behind every image on screen. Nothing is
   * decoded. Images already on disk, queued or downloading are skipped. A view asking for a
   * queued prefetch moves it ahead; one asking for a prefetch in flight waits on it.
   */
  static prefetch(images: CachedRemoteImage[], tag: string): void
  /**
   * Drops the prefetches queued under `tag` that haven't started. Those in flight finish.
   * Replace a tag's set with `cancelPrefetch(tag)` and then `prefetch(images, tag)`.
   */
  static cancelPrefetch(tag: string): void
  /**
   * The path of the image's cached file, downloaded first (ahead of prefetches) if it isn't on
   * disk. The cache or the operating system can evict this file after the call.
   */
  static file(image: CachedRemoteImage): Promise<string>
}
