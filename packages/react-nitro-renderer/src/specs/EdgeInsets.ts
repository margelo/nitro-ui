import type { ViewController } from './ViewController.nitro'

/** Insets in points from the edges of a {@linkcode ViewController}'s root view. */
export interface EdgeInsets {
  /** Distance from the top edge, in points. */
  readonly top: number
  /** Distance from the right edge, in points. */
  readonly right: number
  /** Distance from the bottom edge, in points. */
  readonly bottom: number
  /** Distance from the left edge, in points. */
  readonly left: number
}
