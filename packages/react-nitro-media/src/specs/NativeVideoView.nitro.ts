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
}
