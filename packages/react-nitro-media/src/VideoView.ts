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
}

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
})
