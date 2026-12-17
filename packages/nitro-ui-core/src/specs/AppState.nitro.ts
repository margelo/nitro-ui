import { Android, iOS, type HybridObject } from 'nitro-core'
import type { ListenerSubscription } from '../ListenerSubscription'

export * from '#nitro/AppState'

/**
 * Whether the app is in the foreground.
 * - `active`: in the foreground and receiving events.
 * - `inactive`: visible but not receiving events, such as during a call or while the app switcher shows.
 * - `background`: not visible.
 */
export type AppStateStatus = 'active' | 'inactive' | 'background'

@Android({
  language: 'kotlin',
  implementation: { className: 'HybridAppState' },
})
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridAppState',
  },
})
export declare class AppState extends HybridObject {
  public constructor()
  readonly currentState: AppStateStatus
  addOnStateChangedListener(listener: (state: AppStateStatus) => void): ListenerSubscription
}
