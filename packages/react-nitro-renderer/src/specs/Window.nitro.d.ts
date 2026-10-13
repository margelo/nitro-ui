import type { HybridObject } from 'nitro-modules'
import type { Screen } from './Screen.nitro'

export declare class Window extends HybridObject<{ ios: 'swift' }> {
  readonly screen: Screen
  makeKeyAndVisible(): void
}
