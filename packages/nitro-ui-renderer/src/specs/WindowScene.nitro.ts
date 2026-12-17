import { Android, iOS, type HybridObject } from 'nitro-core'
import type { ListenerSubscription } from './ListenerSubscription'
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

  /** URLs received before this scene's root was created. Available during registerRoot. */
  readonly initialURLs: string[]

  /** Receives each subsequent URL for this scene. Register during root creation to observe every link. */
  addOnOpenURLListener(listener: (url: string) => void): ListenerSubscription
}
