import { Android, iOS, type HybridObject } from 'nitro-core'
import type { ListenerSubscription } from './ListenerSubscription'
import type { MediaSource } from './MediaSource'

export * from '#nitro/MediaDownloads'

/**
 * Where a download is.
 * - `queued`: Waiting to start, for example while the stream's tracks load or another download runs.
 * - `downloading`: Receiving data.
 * - `paused`: Stopped by `pause()`. Call `resume()` to continue.
 * - `completed`: Ready to play offline with `getLocalSource()`.
 * - `failed`: Stopped by an error. Read `error`, then call `resume()` to try again.
 */
export type DownloadState = 'queued' | 'downloading' | 'paused' | 'completed' | 'failed'

/** A download and its progress. */
export interface Download {
  /** The ID passed to `download()`. */
  id: string
  /** The URI of the downloaded source. */
  uri: string
  state: DownloadState
  /** From `0` to `1`. An estimate until the download completes. */
  progress: number
  /** The bytes received so far. `0` on iOS for HLS streams, which only report `progress`. */
  bytesDownloaded: number
  /** Why the download failed, while `state` is `failed`. */
  error?: string
}

/** Choices for a new download. */
export interface DownloadOptions {
  /**
   * HLS and DASH only. Downloads the best video quality with a peak bitrate at
   * or below this value, in bits per second. Defaults to the best quality.
   */
  maxBitrate?: number
}

/**
 * Downloads media to play without a network connection.
 *
 * Every instance shares one list of downloads, which persists across app
 * launches. Downloads keep running while the app is in the background.
 *
 * On iOS HLS streams download with `AVAssetDownloadURLSession` and files
 * download with a background `URLSession`. On Android a Media3
 * `DownloadManager` downloads in `MediaDownloadService`, which apps declare
 * in their manifest. See the downloads guide in the media docs.
 *
 * DRM protected sources cannot be downloaded yet.
 */
@Android({
  language: 'kotlin',
  implementation: { className: 'HybridMediaDownloads' },
})
@iOS({
  language: 'swift',
  implementation: { className: 'HybridMediaDownloads' },
})
export declare class MediaDownloads extends HybridObject {
  public constructor()

  /** Every download, oldest first. */
  readonly downloads: Download[]

  /**
   * Starts downloading `source`. A failed download with the same `id` starts over.
   * @throws If a download with `id` already exists and has not failed, or if the source cannot be downloaded.
   */
  download(id: string, source: MediaSource, options?: DownloadOptions): void
  /** Pauses a queued or running download. */
  pause(id: string): void
  /** Continues a paused download, or retries a failed one. */
  resume(id: string): void
  /** Cancels the download if it is running and deletes its data. */
  remove(id: string): void
  /**
   * A source that plays the completed download offline, with the original
   * source's metadata. `undefined` until the download completes.
   */
  getLocalSource(id: string): MediaSource | undefined

  /** Runs when a download is added, changes state, makes progress or is removed. */
  addOnDownloadsChangedListener(listener: () => void): ListenerSubscription
}
