import { Android, iOS } from 'nitro-core'
import type { View } from './View.nitro'
import type { Point } from './Gestures/PanGestureRecognizer.nitro'

export * from '#nitro/LinearGradient'

/** A {@linkcode View} with a gradient drawn behind its children. */
@Android({ language: 'kotlin', implementation: { className: 'HybridLinearGradient' } })
@iOS({ language: 'swift', implementation: { className: 'HybridLinearGradient' } })
export declare class LinearGradient extends View {
  /** Creates an unconfigured gradient. Set at least two {@linkcode LinearGradient.colors} before calling {@linkcode View.afterUpdate}. */
  public constructor()

  /**
   * At least two colors as integers in 0xRRGGBBAA format.
   * Empty arrays, single-color arrays, and invalid colors throw during {@linkcode View.afterUpdate}.
   */
  colors: number[]
  /**
   * Finite, nondecreasing stop positions from zero to one, with one entry per {@linkcode LinearGradient.colors} item.
   * Invalid stops throw during {@linkcode View.afterUpdate}. Omitted stops are evenly spaced.
   */
  locations?: number[]
  /** Finite start point in normalized view coordinates; defaults to top center (0.5, 0). */
  start: Point
  /** Finite end point in normalized view coordinates; defaults to bottom center (0.5, 1). */
  end: Point
}
