import { Android, iOS } from 'nitro-core'
import type { Point } from './Gestures/PanGestureRecognizer.nitro'
import type { View } from './View.nitro'

export * from '#nitro/ContainerView'

/** Color stops and direction for a container's linear gradient background. */
export type LinearGradientOptions = {
  /** At least two colors as unsigned 32-bit 0xRRGGBBAA sRGB numbers. */
  colors: number[]
  /** Nondecreasing positions from zero to one, one per color. Defaults to even spacing. */
  locations?: number[]
  /** Start in normalized view coordinates. Defaults to top center (0.5, 0). */
  start?: Point
  /** End in normalized view coordinates. Defaults to bottom center (0.5, 1). */
  end?: Point
}

/** Resolved box shadow in logical units, with a packed 0xRRGGBBAA color. */
export type BoxShadowOptions = {
  offsetX: number
  offsetY: number
  blurRadius: number
  spreadDistance: number
  color: number
  inset: boolean
}

/**
 * Radii for single corners, in logical units. A corner left out uses {@linkcode View.cornerRadius}
 * when {@linkcode View.maskedCorners} includes it, and stays square otherwise.
 */
export type CornerRadii = {
  topLeft?: number
  topRight?: number
  bottomLeft?: number
  bottomRight?: number
}

/** The native container created by {@linkcode Application.createView}. */
@Android({ language: 'kotlin', implementation: { className: 'HybridView' } })
@iOS({ language: 'swift', implementation: { className: 'HybridContainerView' } })
export declare class ContainerView extends View {
  protected constructor()

  /**
   * Replaces the background with a linear gradient behind the children and border.
   * Use {@linkcode View.setBackgroundColor} to replace or remove it.
   * @throws If the colors, locations, or endpoints are invalid.
   */
  setBackgroundGradient(gradient: LinearGradientOptions): void

  /**
   * Replaces all box shadows. The first is frontmost. Pass an empty array to clear.
   * Set `renderEffectOnAndroid` to use the previous Android outset renderer for this view.
   */
  setBoxShadows(shadows: BoxShadowOptions[], renderEffectOnAndroid?: boolean): void

  /**
   * Rounds single corners with their own radius. The background, border, box shadows and clipping
   * follow the same shape. When adjacent radii add up to more than the side between them, all four
   * shrink by the same factor. Pass `undefined` to round only with {@linkcode View.cornerRadius}.
   * While the corners differ, a change of the radii or the size inside an animation applies without animating the shape.
   * @throws If a radius is negative or not finite.
   */
  setCornerRadii(radii?: CornerRadii): void
}
