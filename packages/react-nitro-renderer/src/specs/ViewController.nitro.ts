import { iOS, type HybridObject } from 'nitro-modules'
import type { View } from './View.nitro'
import type { ListenerSubscription } from './ListenerSubscription'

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
  present(other: ViewController, animated: boolean, completion: () => void): void
  dismiss(animated: boolean, completion: () => void): void
  removeAllChildren(): void
  addOnKeyPressedListener(key: string, modifiers: ModifierKey[], onPress: () => void): ListenerSubscription
}
