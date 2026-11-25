import { Android, iOS } from 'nitro-core'
import type { View } from 'react-nitro-renderer/hybrids'

export * from '#nitro/NativeLiquidGlassContainerView'

/** A view that renders its liquid glass children into a combined effect. */
@iOS({ language: 'swift', implementation: { className: 'HybridNativeLiquidGlassContainerView' } })
@Android({ language: 'kotlin', implementation: { className: 'HybridNativeLiquidGlassContainerView' } })
export declare class NativeLiquidGlassContainerView extends View {
  public constructor()
  /** The distance between glass elements at which they begin to merge. */
  spacing: number
}
