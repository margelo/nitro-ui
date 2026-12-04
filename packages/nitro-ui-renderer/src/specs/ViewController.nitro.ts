import { Android, iOS, type HybridObject } from 'nitro-core'
import type { View } from './View.nitro'
import type { ListenerSubscription } from './ListenerSubscription'
import type { EdgeInsets } from './EdgeInsets'
import type { Size } from './Size'

export * from '#nitro/ViewController'

export type ModifierKey = 'command' | 'alternate' | 'control' | 'shift'

@Android({
  language: 'kotlin',
  implementation: { className: 'HybridViewController' },
})
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridViewController',
  },
  protocolConformances: [{ protocol: 'ViewController' }],
})
export declare class ViewController extends HybridObject {
  public constructor()

  readonly view: View
  /** Bottom safe-area content covered by the docked software keyboard, in points. */
  readonly keyboardInset: number
  /**
   * Observes the inset on every frame while the keyboard moves.
   * On iOS the value is predicted for the frame being drawn, from the animation UIKit moves the keyboard with.
   */
  addOnKeyboardInsetChangedListener(listener: (inset: number) => void): ListenerSubscription
  /** How far the docked software keyboard reaches above the bottom edge of the root view, in points. */
  readonly keyboardHeight: number
  /**
   * Observes the keyboard's height along with the height it is moving to.
   * iOS calls `listener` for every keyframe of a transition before the transition starts, and animates each view
   * through the frames the calls leave it with. Android calls it on every frame.
   */
  addOnKeyboardHeightChangedListener(listener: (height: number, targetHeight: number) => void): ListenerSubscription
  /**
   * Observes changes to this controller's root {@linkcode View.safeAreaInsets}.
   * Remove the returned subscription when observation is no longer needed.
   */
  addOnSafeAreaInsetsChangedListener(listener: (insets: EdgeInsets) => void): ListenerSubscription
  /**
   * Observes changes to this controller's root view size, in points.
   * Remove the returned subscription when observation is no longer needed.
   * Read the initial size through {@linkcode View.getFrame}.
   */
  addOnSizeChangedListener(listener: (size: Size) => void): ListenerSubscription
  present(other: ViewController, animated: boolean, completion: () => void): void
  dismiss(animated: boolean, completion: () => void): void
  addOnKeyPressedListener(key: string, modifiers: ModifierKey[], onPress: () => void): ListenerSubscription
}
