import type { ListenerSubscription } from './ListenerSubscription'
import { AppState as NativeAppState, type AppStateStatus } from './specs/AppState.nitro'

export type { AppStateStatus }

// Created on first use, so apps that never read the app state don't pay for it at startup.
let nativeAppState: NativeAppState | undefined

function getNativeAppState(): NativeAppState {
  if (nativeAppState === undefined) nativeAppState = new NativeAppState()
  return nativeAppState
}

/** Reports whether the app is in the foreground. */
export const AppState = {
  /** The app's current state. */
  get currentState(): AppStateStatus {
    return getNativeAppState().currentState
  },

  /**
   * Calls {@linkcode listener} when the app becomes active, inactive, or moves to the background.
   * On Android, leaving the foreground is reported after a short delay so that recreating the
   * Activity, such as on rotation, doesn't report a change.
   * Remove the returned subscription when observation is no longer needed.
   */
  addOnStateChangedListener(listener: (state: AppStateStatus) => void): ListenerSubscription {
    return getNativeAppState().addOnStateChangedListener(listener)
  },
}
