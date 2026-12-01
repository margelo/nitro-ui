import { Android, iOS, type HybridObject } from 'nitro-core'
import type { ListenerSubscription } from './ListenerSubscription'
import type { AudioMixingMode, MediaSource, PlaybackTime, PlayerState, VideoSize } from './MediaSource'

export * from '#nitro/MediaPlayer'

/**
 * Plays audio, video, or both from one source.
 *
 * A player is independent of any view. It plays, buffers and reports state on
 * its own, so it can be created before a view exists, moved between views,
 * or used with no view at all. Show its picture with a `VideoView`.
 *
 * All members run synchronously on the main thread. Call `release()` when
 * finished, or create the player with `useMediaPlayer`, which releases it on unmount.
 */
@Android({
  language: 'kotlin',
  implementation: { className: 'HybridMediaPlayer' },
  implementedInterfaces: [{ interface: 'NativeMediaPlayer', package: 'com.margelo.nitro.media' }],
})
@iOS({
  language: 'swift',
  implementation: { className: 'HybridMediaPlayer' },
  protocolConformances: [{ protocol: 'NativeMediaPlayer' }],
})
export declare class MediaPlayer extends HybridObject {
  public constructor()

  /** The current source in the queue, or `undefined` when the player has none. */
  readonly source: MediaSource | undefined
  /**
   * Replaces the current source and starts loading it. Pass `undefined` to unload.
   * Keeps `isPlaying`: a playing player starts the new source when it is ready.
   */
  replace(source: MediaSource | undefined): void
  /**
   * Replaces the current source and resolves once it can play.
   * @throws If the source fails to load, or another source replaces it first.
   */
  replaceAsync(source: MediaSource): Promise<void>

  /**
   * The sources this player plays in order, moving to the next one when one ends.
   * `replace()` sets a queue of one. Empty when the player has no source.
   */
  readonly queue: MediaSource[]
  /**
   * Replaces the queue and loads `queue[startIndex]`. Keeps `isPlaying`, like `replace()`.
   * @param startIndex Defaults to `0`.
   */
  setQueue(queue: MediaSource[], startIndex?: number): void
  /** Loads `queue[index]` from its start position. */
  skipTo(index: number): void
  /** Loads the next source. Does nothing on the last one. */
  next(): void
  /**
   * Seeks to the start when more than 3 seconds have played, like a media remote.
   * Otherwise loads the previous source.
   */
  previous(): void

  /** Starts or resumes playback. A loading source starts once it is ready. */
  play(): void
  pause(): void
  /**
   * Seeks to a position in seconds.
   * @param tolerance How far from `seconds` the player may land, in seconds,
   * in exchange for a faster seek. Defaults to `0`, an exact seek.
   */
  seekTo(seconds: number, tolerance?: number): void
  /** Seeks relative to the current position, in seconds. */
  seekBy(seconds: number): void
  /** Seeks to the start and plays. */
  replay(): void
  /**
   * Stops playback, frees decoders and network resources, and moves `status` to `'released'`.
   * State listeners hear that change, then every listener is removed.
   */
  release(): void

  /** The current state. A new object on every read. */
  readonly state: PlayerState
  /**
   * Runs when the state changes, with the state before the change. Changes made
   * together, such as a source finishing loading, arrive as one call.
   */
  addOnStateChangedListener(listener: (state: PlayerState, previous: PlayerState) => void): ListenerSubscription

  /** In seconds. */
  readonly currentTime: number
  /** How far the player has buffered, in seconds from the start. */
  readonly bufferedPosition: number
  /** Runs every `timeUpdateInterval` while playing, and after seeks. */
  addOnTimeChangedListener(listener: (time: PlaybackTime) => void): ListenerSubscription
  /** How often time listeners run while playing, in seconds. Defaults to `0.25`. */
  timeUpdateInterval: number

  /** `1` is normal speed. Defaults to `1`. */
  playbackRate: number
  /** Keeps the original pitch when `playbackRate` is not `1`. Defaults to `true`. */
  preservesPitch: boolean
  /** From `0` to `1`. Defaults to `1`. */
  volume: number
  /** Defaults to `false`. */
  muted: boolean
  /** Restarts from the beginning instead of ending. Defaults to `false`. */
  loop: boolean

  /**
   * Keeps playing while the app is in the background or the screen is locked. Defaults to `false`.
   *
   * When `false`, the player pauses when the app goes to the background and
   * resumes when the app returns, if it was playing.
   *
   * Needs the `audio` background mode on iOS. On Android the system can stop a
   * background app at any time, so also turn on `showNowPlayingNotification`,
   * which keeps playback in a foreground service.
   */
  staysActiveInBackground: boolean
  /**
   * Shows this player on the lock screen and in the system media controls while it plays,
   * using the source's `metadata`. Defaults to `false`.
   *
   * One player owns the now playing info at a time: the last one that started playing with this turned on.
   * Needs the `audio` background mode on iOS, and `MediaPlaybackService` in the Android manifest.
   */
  showNowPlayingNotification: boolean
  /** Defaults to `'auto'`. */
  audioMixingMode: AudioMixingMode

  /**
   * Plays the audio track with this `id` from `state.audioTracks`.
   * Pass `undefined` to let the player choose, which is the default.
   * @throws If no track has this `id`.
   */
  selectAudioTrack(id: string | undefined): void
  /**
   * Shows the subtitle track with this `id` from `state.subtitleTracks`. Pass `undefined` to turn subtitles off.
   * @throws If no track has this `id`.
   */
  selectSubtitleTrack(id: string | undefined): void
  /** Caps the video bitrate, in bits per second, for example to save data. `0`, the default, means no cap. */
  preferredMaxBitrate: number
  /** Caps the video resolution of adaptive streams. Zero width and height, the default, mean no cap. */
  preferredMaxResolution: VideoSize

  /**
   * iOS only. Lets the player send video to an AirPlay device instead of mirroring the screen.
   * Defaults to `true`. Read whether it is playing there from `state.isExternalPlaybackActive`.
   */
  allowsExternalPlayback: boolean
}
