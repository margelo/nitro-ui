import type { WebSocket } from './specs/WebSocket.nitro'

/** Owns a listener registered on a {@linkcode WebSocket}. */
export interface ListenerSubscription {
  /** Removes this listener. Safe to call more than once; an in-flight event may still arrive. */
  remove: () => void
}
