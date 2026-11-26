import { Android, iOS } from 'nitro-core'
import type { View } from 'react-nitro-renderer/hybrids'
import type { FrameRenderer } from '../FrameRenderer.nitro'

export * from '#nitro/FrameRendererView'

export interface FrameRendererViewProps {
  renderer?: FrameRenderer
}

export interface FrameRendererViewMethods {}

/**
 * The {@linkcode FrameRendererView} Hybrid View.
 *
 * A {@linkcode FrameRendererView} can be rendered via the
 * {@linkcode NativeFrameRendererView} component.
 *
 * @see {@linkcode FrameRendererViewProps}
 * @see {@linkcode FrameRendererViewMethods}
 * @see {@linkcode NativeFrameRendererView}
 */
@iOS({ language: 'swift', implementation: { className: 'HybridFrameRendererView' } })
@Android({ language: 'kotlin', implementation: { className: 'HybridFrameRendererView', package: ['views'] } })
export declare class FrameRendererView extends View implements FrameRendererViewProps, FrameRendererViewMethods {
  public constructor()
  renderer?: FrameRenderer
}
