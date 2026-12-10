import { Android, iOS } from 'nitro-core'
import type { GestureRecognizer } from './GestureRecognizer.nitro'
import type { View } from '../View.nitro'
import type { Point } from './PanGestureRecognizer.nitro'

export * from '#nitro/PinchGestureRecognizer'

/** A two-finger pinch on its attached view. */
@Android({ language: 'kotlin', implementation: { className: 'HybridPinchGestureRecognizer' } })
@iOS({ language: 'swift', implementation: { className: 'HybridPinchGestureRecognizer' } })
export declare class PinchGestureRecognizer extends GestureRecognizer {
  public constructor()

  /** The scale relative to the beginning of this pinch. */
  readonly scale: number
  /** The center of the touches in the attached view's logical coordinates. */
  readonly location: Point
  onPinch?: (recognizer: PinchGestureRecognizer, view: View) => void
}
