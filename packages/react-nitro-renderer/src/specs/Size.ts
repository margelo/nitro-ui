import type { ViewController } from './ViewController.nitro'

/** A view's dimensions in points. See {@linkcode ViewController.addOnSizeChangedListener}. */
export interface Size {
  /** Horizontal extent in points. */
  width: number
  /** Vertical extent in points. */
  height: number
}
