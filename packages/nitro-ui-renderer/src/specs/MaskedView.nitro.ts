import { Android, iOS } from 'nitro-core'
import type { View } from './View.nitro'

export * from '#nitro/MaskedView'

/**
 * A {@linkcode View} whose first child supplies an alpha mask for all subsequent children.
 * Mask colors are ignored; transparent pixels hide the content behind them.
 */
@Android({ language: 'kotlin', implementation: { className: 'HybridMaskedView' } })
@iOS({ language: 'swift', implementation: { className: 'HybridMaskedView' } })
export declare class MaskedView extends View {
  /** Creates an empty masked view. */
  public constructor()
}
