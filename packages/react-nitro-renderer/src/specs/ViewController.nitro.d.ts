import type { HybridObject } from 'nitro-modules'
import type { View } from './View.nitro'
import type { ListenerSubscription } from './ListenerSubscription'

export type ModifierKey = 'command' | 'alternate' | 'control' | 'shift'

export declare class ViewController extends HybridObject<{ ios: 'swift' }> {
  readonly view: View
  present(other: ViewController, animated: boolean, completion: () => void): void
  dismiss(animated: boolean, completion: () => void): void
  removeAllChildren(): void
  addOnKeyPressedListener(key: string, modifiers: ModifierKey[], onPress: () => void): ListenerSubscription
}
