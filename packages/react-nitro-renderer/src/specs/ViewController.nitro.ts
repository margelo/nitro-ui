import { iOS, type HybridObject } from 'nitro-core'
import type { View } from './View.nitro'
import type { ListenerSubscription } from './ListenerSubscription'
import type { EdgeInsets } from './EdgeInsets'
import type { Window } from './Window.nitro'

export * from '#nitro/ViewController'

export type ModifierKey = 'command' | 'alternate' | 'control' | 'shift'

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
  /** The window containing this controller's view, or undefined while detached. */
  readonly window: Window | undefined
  /** The current safe area of this controller's root view, in points. */
  readonly safeAreaInsets: EdgeInsets
  /**
   * Observes changes to {@linkcode safeAreaInsets}.
   * Remove the returned subscription when observation is no longer needed.
   */
  addOnSafeAreaInsetsChangedListener(listener: (insets: EdgeInsets) => void): ListenerSubscription
  present(other: ViewController, animated: boolean, completion: () => void): void
  dismiss(animated: boolean, completion: () => void): void
  addOnKeyPressedListener(key: string, modifiers: ModifierKey[], onPress: () => void): ListenerSubscription
}
