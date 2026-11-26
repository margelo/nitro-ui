import { Android, iOS, type HybridObject } from 'nitro-core'
import type { Frame } from './instances/Frame.nitro'
import type { FrameRendererView } from './views/FrameRendererView.nitro'

export * from '#nitro/FrameRenderer'

/**
 * A {@linkcode FrameRenderer} is an object that can
 * render {@linkcode Frame}s into a given target.
 *
 * For example, when a {@linkcode FrameRendererView} is
 * connected to a {@linkcode FrameRenderer}, it renders
 * its {@linkcode Frame}s on screen.
 *
 * You could also build a custom video recorder that
 * accepts {@linkcode Frame}s via a {@linkcode FrameRenderer}.
 */
@iOS({ language: 'swift', allowMultipleImplementations: true })
@Android({ language: 'kotlin', allowMultipleImplementations: true })
export declare class FrameRenderer extends HybridObject {
  /**
   * Synchronously renders the given {@linkcode Frame}.
   */
  renderFrame(frame: Frame): void
}
