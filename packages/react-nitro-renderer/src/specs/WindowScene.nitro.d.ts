import type { HybridObject } from 'nitro-modules'
import type { Window } from './Window.nitro'

export declare class WindowScene extends HybridObject<{ ios: 'swift' }> {
  readonly windows: Window[]
}
