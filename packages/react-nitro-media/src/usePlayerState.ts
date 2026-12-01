import { useCallback, useSyncExternalStore } from 'react'
import type { MediaPlayer } from './specs/MediaPlayer.nitro'
import type { PlayerState } from './specs/MediaSource'
import { createStore, type Store } from './store'

const stateStores = new WeakMap<MediaPlayer, Store<PlayerState>>()
const timeStores = new WeakMap<MediaPlayer, Store<number>>()

function getStateStore(player: MediaPlayer): Store<PlayerState> {
  const existing = stateStores.get(player)
  if (existing !== undefined) return existing
  const store = createStore(
    () => player.state,
    (onChange) => [player.addOnStateChangedListener(onChange)],
  )
  stateStores.set(player, store)
  return store
}

function getTimeStore(player: MediaPlayer): Store<number> {
  const existing = timeStores.get(player)
  if (existing !== undefined) return existing
  // A new source or a seek moves the time without a time update while paused.
  const store = createStore(
    () => player.currentTime,
    (onChange) => [player.addOnTimeChangedListener(onChange), player.addOnStateChangedListener(onChange)],
  )
  timeStores.set(player, store)
  return store
}

/**
 * Reads a player's state and re-renders when it changes.
 *
 * Pass `select` to re-render only when part of the state changes. It must return
 * a primitive or a value from the state, not a new object.
 *
 * @example
 * ```tsx
 * const { status, isPlaying, duration } = usePlayerState(player)
 * const isBuffering = usePlayerState(player, (state) => state.isBuffering)
 * ```
 */
export function usePlayerState(player: MediaPlayer): PlayerState
export function usePlayerState<Selected>(player: MediaPlayer, select: (state: PlayerState) => Selected): Selected
export function usePlayerState<Selected>(
  player: MediaPlayer,
  select?: (state: PlayerState) => Selected,
): PlayerState | Selected {
  const store = getStateStore(player)
  const getSnapshot = useCallback(
    () => (select === undefined ? store.getSnapshot() : select(store.getSnapshot())),
    [store, select],
  )
  return useSyncExternalStore(store.subscribe, getSnapshot)
}

/**
 * Reads a player's position in seconds and re-renders every `timeUpdateInterval` while playing.
 * Use it in a small component, such as a progress bar, so only that component re-renders.
 */
export function useCurrentTime(player: MediaPlayer): number {
  const store = getTimeStore(player)
  return useSyncExternalStore(store.subscribe, store.getSnapshot)
}
