/** Owns a listener registered with `Linking.addOnURLReceivedListener`. */
export interface ListenerSubscription {
  /** Removes this listener. Safe to call more than once. */
  remove: () => void
}
