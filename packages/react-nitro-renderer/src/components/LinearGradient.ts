import { LinearGradient as NativeLinearGradient } from '../specs/LinearGradient.nitro'
import type { Point } from '../specs/Gestures/PanGestureRecognizer.nitro'
import { registerView } from '../ViewRegistry'
import { viewPropsSetters } from '../ViewPropSetters'
import type { ViewProps } from './View'

/** Layout and color stops for {@linkcode LinearGradient}. */
export type LinearGradientProps = ViewProps & {
  /** At least two colors in 0xRRGGBBAA format. Empty and single-color arrays throw. */
  colors: number[]
  /** Finite, nondecreasing stops from zero to one, one per color. Invalid stops throw; omitted stops are evenly spaced. */
  locations?: number[]
  /** Start point in normalized view coordinates. Defaults to top center. */
  start?: Point
  /** End point in normalized view coordinates. Defaults to bottom center. */
  end?: Point
}

/**
 * Draws a gradient behind its children using {@linkcode LinearGradientProps}.
 * Invalid colors, stops, or non-finite endpoints throw during an update.
 */
export const LinearGradient = registerView('LinearGradient', () => new NativeLinearGradient(), {
  ...viewPropsSetters,
  colors(view, value) { view.colors = value },
  locations(view, value) { view.locations = value },
  start(view, value) { view.start = value ?? { x: 0.5, y: 0 } },
  end(view, value) { view.end = value ?? { x: 0.5, y: 1 } },
})
