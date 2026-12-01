/** Owns a listener registered on a player or view. */
export interface ListenerSubscription {
  /** Removes this listener. Safe to call more than once. */
  remove: () => void
}
