import type { ViewController } from './ViewController.nitro'
import type { Window } from './Window.nitro'

/** Dimensions in points. See {@linkcode Window.size} and {@linkcode ViewController.addOnSizeChangedListener}. */
export interface Size {
  /** Horizontal extent in points. */
  width: number
  /** Vertical extent in points. */
  height: number
}
