import { Android, iOS, type HybridObject } from 'nitro-core'
import type { Window } from './Window.nitro'

export * from '#nitro/WindowScene'

@Android({
  language: 'kotlin',
  implementation: { className: 'HybridWindowScene' },
})
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridWindowScene',
  },
  protocolConformances: [{ protocol: 'WindowScene' }],
})
export declare class WindowScene extends HybridObject {
  readonly windows: Window[]
}
