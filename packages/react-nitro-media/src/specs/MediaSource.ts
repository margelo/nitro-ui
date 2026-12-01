/**
 * How a {@linkcode MediaSource} is packaged.
 * - `auto`: Infers the format from the URI. Use it unless the URI has no usable extension.
 * - `hls`: An HTTP Live Streaming playlist (`.m3u8`).
 * - `dash`: A DASH manifest (`.mpd`). Android only; iOS reports an error.
 * - `smoothStreaming`: A Smooth Streaming manifest. Android only; iOS reports an error.
 * - `progressive`: A single file such as MP4, MOV, MP3 or M4A.
 */
export type MediaContentType = 'auto' | 'hls' | 'dash' | 'smoothStreaming' | 'progressive'

/** Describes a source on the lock screen and in system media controls. */
export interface MediaMetadata {
  title?: string
  artist?: string
  albumTitle?: string
  /** An `https:` or `file:` URL of a square image. */
  artworkUri?: string
}

/**
 * A DRM system.
 * - `fairplay`: Apple FairPlay Streaming. iOS only.
 * - `widevine`: Google Widevine. Android only.
 * - `clearkey`: W3C ClearKey. Android only.
 */
export type DrmType = 'fairplay' | 'widevine' | 'clearkey'

/** How to get the keys for a protected source. */
export interface DrmConfig {
  type: DrmType
  /** The license server URL. Key requests are sent to it with HTTP POST. */
  licenseServer: string
  /** HTTP headers for license requests, such as an `Authorization` header. */
  headers?: Record<string, string>
  /** FairPlay only. The URL of the app certificate. */
  certificateUri?: string
  /** Android only. Allows key rotation with several sessions. Defaults to `false`. */
  multiSession?: boolean
}

/** Something a player can play: video, audio, or both. */
export interface MediaSource {
  /** A remote `https:` URL or a local `file:` URL. */
  uri: string
  /** HTTP headers sent with every request for this source, such as an `Authorization` header. */
  headers?: Record<string, string>
  /** Defaults to `'auto'`. */
  contentType?: MediaContentType
  /** The position in seconds where playback starts. Defaults to `0`. */
  startPosition?: number
  /** Shown while the player owns the now playing info. See `showNowPlayingNotification`. */
  metadata?: MediaMetadata
  /**
   * Stores downloaded media in the shared disk cache, so replaying or preloading
   * the source reads from disk. Android only: AVPlayer has no disk cache for streamed media.
   * Defaults to `false`.
   */
  useCaching?: boolean
  /** Keys for a DRM protected source. */
  drm?: DrmConfig
}

/**
 * How a player's sound mixes with audio from other apps while it plays.
 * - `auto`: `doNotMix` while the player is audible, `mixWithOthers` while it is muted or at volume `0`.
 *   A muted video feed then leaves the user's music playing.
 * - `mixWithOthers`: Plays alongside other apps.
 * - `duckOthers`: Plays alongside other apps and lowers their volume.
 * - `doNotMix`: Pauses or stops audio from other apps.
 */
export type AudioMixingMode = 'auto' | 'mixWithOthers' | 'duckOthers' | 'doNotMix'

/**
 * Where a player is in its lifecycle.
 * - `idle`: No source.
 * - `loading`: The source is loading and cannot play yet.
 * - `ready`: The source can play.
 * - `ended`: Playback reached the end of the last source in the queue. `play()` starts it again from the beginning.
 * - `error`: The source failed. Read `error` for details.
 * - `released`: `release()` was called. The player cannot be used again.
 */
export type PlayerStatus = 'idle' | 'loading' | 'ready' | 'ended' | 'error' | 'released'

/** Why a source failed to load or play. */
export interface PlayerError {
  /** A platform error code, such as an `AVError` code on iOS or a Media3 error code name on Android. */
  code: string
  message: string
}

/** The natural size of a video, in pixels. Both are `0` for audio, or until the size is known. */
export interface VideoSize {
  width: number
  height: number
}

/**
 * Everything about a player that can change, except its position.
 * Read it with `player.state`, or watch it with `addOnStateChangedListener`.
 */
export interface PlayerState {
  status: PlayerStatus
  /** Set while `status` is `'error'`. */
  error?: PlayerError
  /**
   * Whether the player should play: `true` after `play()`, `false` after `pause()`,
   * at the end, and on errors. Stays `true` while buffering.
   */
  isPlaying: boolean
  /** Whether the player wants to play but is waiting for data. */
  isBuffering: boolean
  /** In seconds. `0` while loading and for live streams. */
  duration: number
  isLive: boolean
  /** `1` is normal speed. */
  playbackRate: number
  /** From `0` to `1`. */
  volume: number
  muted: boolean
  videoSize: VideoSize
  /** The index of the current source in the player's `queue`, or `-1` when the queue is empty. */
  currentIndex: number
  /** The audio renditions of the current source, such as languages. Empty until the source loads. */
  audioTracks: MediaTrack[]
  /** The audio track playing now, or `undefined` before the tracks load. */
  selectedAudioTrack?: MediaTrack
  /** The subtitle and caption renditions of the current source. Empty until the source loads. */
  subtitleTracks: MediaTrack[]
  /** `undefined` while subtitles are off. */
  selectedSubtitleTrack?: MediaTrack
  /**
   * The quality levels of an adaptive stream, for display. The player picks among them
   * by bandwidth. Limit the choice with `preferredMaxBitrate` and `preferredMaxResolution`.
   */
  videoTracks: MediaTrack[]
  /** iOS only. Whether the player is playing on an AirPlay device. Always `false` on Android. */
  isExternalPlaybackActive: boolean
}

/** A player's position. */
export interface PlaybackTime {
  /** In seconds. */
  currentTime: number
  /** How far the player has buffered, in seconds from the start. */
  bufferedPosition: number
}

/**
 * An audio, subtitle or video rendition of the current source, such as a
 * language or a quality level of an HLS or DASH stream.
 */
export interface MediaTrack {
  /** Identifies the track within the current source. Changes when the source changes. */
  id: string
  /** A name to show, such as "English" or "Commentary", when the source provides one. */
  label?: string
  /** A BCP 47 language tag, such as `en` or `pt-BR`. */
  language?: string
  /** Video tracks only. In bits per second. */
  bitrate?: number
  /** Video tracks only. In pixels. */
  width?: number
  /** Video tracks only. In pixels. */
  height?: number
}
