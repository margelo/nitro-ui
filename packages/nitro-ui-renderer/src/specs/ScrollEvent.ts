import type { Point } from './Gestures/PanGestureRecognizer.nitro'

/** The native scroll position in logical points, including overscroll where supported. */
export interface ScrollEvent {
  contentOffset: Point
}
