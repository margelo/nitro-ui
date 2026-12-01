import { Android, iOS } from 'nitro-core'
import type { View } from 'react-nitro-renderer/hybrids'
import type { MediaPlayer } from './MediaPlayer.nitro'

export * from '#nitro/NativeVideoView'

/**
 * How a video fits inside its view.
 * - `contain`: Shows the whole video, keeping its aspect ratio. Leftover space is empty.
 * - `cover`: Fills the view, keeping its aspect ratio. Edges may be cropped.
 * - `fill`: Stretches the video to the view's size.
 */
export type VideoContentFit = 'contain' | 'cover' | 'fill'

/** Shows the picture of a {@linkcode MediaPlayer}. */
@iOS({ language: 'swift', implementation: { className: 'HybridNativeVideoView' } })
@Android({ language: 'kotlin', implementation: { className: 'HybridNativeVideoView' } })
export declare class NativeVideoView extends View {
  public constructor()

  /** The player to show. A player shows in one view at a time; setting it here takes it from any other view. */
  player: MediaPlayer | undefined
  contentFit: VideoContentFit
  /** Runs when the view shows the first frame of the current source. */
  onFirstFrameRender: (() => void) | undefined

  /**
   * Lets this view's video play in a floating picture in picture window. Defaults to `false`.
   *
   * Needs the `audio` background mode on iOS, and `android:supportsPictureInPicture="true"`
   * on the Android activity.
   */
  allowsPictureInPicture: boolean
  /**
   * Starts picture in picture when the user leaves the app while the video plays.
   * Needs `allowsPictureInPicture`, and Android 12 or later on Android. Defaults to `false`.
   */
  startsPictureInPictureAutomatically: boolean
  readonly isPictureInPictureActive: boolean
  /**
   * Moves the video into a picture in picture window.
   * @throws If `allowsPictureInPicture` is off, the device does not support it, or the view has no player.
   */
  startPictureInPicture(): void
  stopPictureInPicture(): void
  onPictureInPictureStart: (() => void) | undefined
  onPictureInPictureStop: (() => void) | undefined

  readonly isFullscreen: boolean
  /**
   * Shows the video full screen: in the system player on iOS, and over the app
   * with the system bars hidden on Android, where the back gesture exits.
   * @throws If the view has no player.
   */
  enterFullscreen(): void
  exitFullscreen(): void
  onFullscreenEnter: (() => void) | undefined
  onFullscreenExit: (() => void) | undefined
}
