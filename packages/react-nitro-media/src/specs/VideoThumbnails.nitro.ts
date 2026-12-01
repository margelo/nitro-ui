import { Android, iOS, type HybridObject } from 'nitro-core'
import type { Image } from 'react-nitro-renderer/hybrids'
import type { MediaSource } from './MediaSource'

export * from '#nitro/VideoThumbnails'

/** Limits for generated thumbnails. */
export interface ThumbnailOptions {
  /** In pixels. Thumbnails keep the video's aspect ratio. Defaults to the video's width. */
  maxWidth?: number
  /** In pixels. Defaults to the video's height. */
  maxHeight?: number
  /**
   * Takes the frame at exactly each time, which is slower. Otherwise the nearest
   * keyframe is used. Defaults to `false`.
   */
  exact?: boolean
}

/**
 * Generates images from a video's frames without a player.
 *
 * Works with progressive files such as MP4 and MOV, local or remote.
 * HLS and DASH streams are not supported.
 */
@Android({
  language: 'kotlin',
  implementation: { className: 'HybridVideoThumbnails' },
})
@iOS({
  language: 'swift',
  implementation: { className: 'HybridVideoThumbnails' },
})
export declare class VideoThumbnails extends HybridObject {
  public constructor()

  /**
   * Generates one image for each time, in seconds, in the same order. Runs off the main thread.
   * @throws If the source cannot be read or is a stream.
   */
  generate(source: MediaSource, times: number[], options?: ThumbnailOptions): Promise<Image[]>
}
