export { MediaPlayer } from './specs/MediaPlayer.nitro'
export type { VideoContentFit } from './specs/NativeVideoView.nitro'
export type {
  AudioMixingMode,
  MediaContentType,
  MediaMetadata,
  MediaSource,
  PlaybackTime,
  PlayerError,
  PlayerState,
  PlayerStatus,
  VideoSize,
} from './specs/MediaSource'
export type { ListenerSubscription } from './specs/ListenerSubscription'
export { VideoView, type VideoViewProps } from './VideoView'
export { useMediaPlayer, type MediaPlayerOptions, type MediaSourceInput } from './useMediaPlayer'
export { useCurrentTime, usePlayerState } from './usePlayerState'
