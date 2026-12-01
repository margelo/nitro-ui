import { registerView, viewPropsSetters, type SharedViewProps } from 'react-nitro-renderer'
import type { MediaPlayer } from './specs/MediaPlayer.nitro'
import { NativeVideoView, type VideoContentFit } from './specs/NativeVideoView.nitro'

/** Props for a {@link VideoView}. */
export interface VideoViewProps extends Omit<SharedViewProps, 'children'> {
  /**
   * The player to show. A player shows in one view at a time, so passing it
   * here takes it from any other view. Defaults to no player.
   */
  player?: MediaPlayer
  /** Defaults to `'contain'`. */
  contentFit?: VideoContentFit
  /** Runs when the view shows the first frame of the player's current source. */
  onFirstFrameRender?: () => void
  /**
   * Lets the video play in a floating picture in picture window. Defaults to `false`.
   * Needs the `audio` background mode on iOS and `android:supportsPictureInPicture="true"` on Android.
   */
  allowsPictureInPicture?: boolean
  /**
   * Starts picture in picture when the user leaves the app while the video plays.
   * Needs Android 12 or later on Android. Defaults to `false`.
   */
  startsPictureInPictureAutomatically?: boolean
  onPictureInPictureStart?: () => void
  onPictureInPictureStop?: () => void
  onFullscreenEnter?: () => void
  onFullscreenExit?: () => void
}

/**
 * The native view behind a {@link VideoView}, from its `ref`.
 * Call `startPictureInPicture()` or `enterFullscreen()` on it.
 */
export type VideoViewRef = NativeVideoView

declare module 'react-nitro-renderer' {
  interface ViewDefinitionMap {
    VideoView: { view: NativeVideoView; props: VideoViewProps }
  }
}

/** Shows the picture of a {@link MediaPlayer}. The player keeps playing when the view goes away. */
export const VideoView = registerView('VideoView', () => new NativeVideoView(), {
  ...viewPropsSetters,
  player: (view, player) => { view.player = player },
  contentFit: (view, contentFit) => { view.contentFit = contentFit ?? 'contain' },
  onFirstFrameRender: (view, callback) => { view.onFirstFrameRender = callback },
  allowsPictureInPicture: (view, allows) => { view.allowsPictureInPicture = allows ?? false },
  startsPictureInPictureAutomatically: (view, starts) => { view.startsPictureInPictureAutomatically = starts ?? false },
  onPictureInPictureStart: (view, callback) => { view.onPictureInPictureStart = callback },
  onPictureInPictureStop: (view, callback) => { view.onPictureInPictureStop = callback },
  onFullscreenEnter: (view, callback) => { view.onFullscreenEnter = callback },
  onFullscreenExit: (view, callback) => { view.onFullscreenExit = callback },
})
