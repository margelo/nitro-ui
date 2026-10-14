import { iOS, type HybridObject } from 'nitro-modules'
import type { Window } from './Window.nitro'

export * from '#nitro/WindowScene'

@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridWindowScene',
  },
})
export declare class WindowScene extends HybridObject {
  readonly windows: Window[]
}
