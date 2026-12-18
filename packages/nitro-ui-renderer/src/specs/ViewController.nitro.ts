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
  /** Observes the current inset during keyboard movement, including interactive dismissal. */
  addOnKeyboardInsetChangedListener(listener: (inset: number) => void): ListenerSubscription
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
  /** Whether {@linkcode view} is in a window. A view that is animating out of its window is still in it. */
  readonly isViewInWindow: boolean
  /** Observes {@linkcode view} leaving its window, once any animation that moves it out has ended. */
  addOnViewRemovedFromWindowListener(listener: () => void): ListenerSubscription
  present(other: ViewController, animated: boolean, completion: () => void): void
  dismiss(animated: boolean, completion: () => void): void
  addOnKeyPressedListener(key: string, modifiers: ModifierKey[], onPress: () => void): ListenerSubscription
}
