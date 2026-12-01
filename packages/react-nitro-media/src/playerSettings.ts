import type { MediaPlayer } from './specs/MediaPlayer.nitro'
import type { AudioMixingMode } from './specs/MediaSource'

/**
 * Player settings that hooks apply when they change, like props.
 * Leaving one out, or changing it to `undefined`, applies its default.
 */
export interface MediaPlayerSettings {
  /** Defaults to `false`. */
  loop?: boolean
  /** Defaults to `false`. */
  muted?: boolean
  /** From `0` to `1`. Defaults to `1`. */
  volume?: number
  /** Defaults to `1`. */
  playbackRate?: number
  /** Defaults to `true`. */
  preservesPitch?: boolean
  /** How often time listeners run while playing, in seconds. Defaults to `0.25`. */
  timeUpdateInterval?: number
  /** Keeps playing in the background. Defaults to `false`. See `MediaPlayer.staysActiveInBackground`. */
  staysActiveInBackground?: boolean
  /** Shows lock screen controls while playing. Defaults to `false`. See `MediaPlayer.showNowPlayingNotification`. */
  showNowPlayingNotification?: boolean
  /** Defaults to `'auto'`. */
  audioMixingMode?: AudioMixingMode
}

/** Applies the settings that differ from `previous`. Pass `{}` as `previous` for a new player. */
export function applySettings(player: MediaPlayer, options: MediaPlayerSettings, previous: MediaPlayerSettings): void {
  if (options.loop !== previous.loop) player.loop = options.loop ?? false
  if (options.muted !== previous.muted) player.muted = options.muted ?? false
  if (options.volume !== previous.volume) player.volume = options.volume ?? 1
  if (options.playbackRate !== previous.playbackRate) player.playbackRate = options.playbackRate ?? 1
  if (options.preservesPitch !== previous.preservesPitch) player.preservesPitch = options.preservesPitch ?? true
  if (options.timeUpdateInterval !== previous.timeUpdateInterval) {
    player.timeUpdateInterval = options.timeUpdateInterval ?? 0.25
  }
  if (options.staysActiveInBackground !== previous.staysActiveInBackground) {
    player.staysActiveInBackground = options.staysActiveInBackground ?? false
  }
  if (options.showNowPlayingNotification !== previous.showNowPlayingNotification) {
    player.showNowPlayingNotification = options.showNowPlayingNotification ?? false
  }
  if (options.audioMixingMode !== previous.audioMixingMode) {
    player.audioMixingMode = options.audioMixingMode ?? 'auto'
  }
}
