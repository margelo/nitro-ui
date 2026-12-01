import { useEffect, useRef, useState } from 'react'
import { applySettings, type MediaPlayerSettings } from './playerSettings'
import { MediaPlayer } from './specs/MediaPlayer.nitro'
import { MediaPreloader } from './specs/MediaPreloader.nitro'
import type { MediaSource } from './specs/MediaSource'

type PoolSlot = {
  player: MediaPlayer
  key: string | undefined
  lastUsed: number
}

/**
 * A fixed set of players reused for many sources, such as the items of a feed.
 *
 * `acquire` returns the player already showing a key, or loads the source into
 * the least recently used player. Keeping the current, next and previous items
 * acquired keeps them loaded, so swiping to them starts instantly.
 */
export class MediaPlayerPool {
  private readonly slots: PoolSlot[]
  private clock = 0
  private released = false
  private settings: MediaPlayerSettings = {}

  /**
   * @param size How many players to create, for example `3` for the previous, current and next item.
   * @param settings Applied to every player, for example `{ loop: true }`.
   */
  constructor(size: number, settings: MediaPlayerSettings = {}) {
    if (!Number.isInteger(size) || size < 1) throw new Error(`A pool needs at least one player, got ${size}.`)
    this.slots = Array.from({ length: size }, () => ({ player: new MediaPlayer(), key: undefined, lastUsed: 0 }))
    this.applySettings(settings)
  }

  /** Whether {@link release} was called. */
  get isReleased(): boolean {
    return this.released
  }

  /** Every player in the pool. */
  get players(): readonly MediaPlayer[] {
    return this.slots.map((slot) => slot.player)
  }

  /** Applies the settings that changed since the last call to every player. */
  applySettings(settings: MediaPlayerSettings): void {
    for (const slot of this.slots) applySettings(slot.player, settings, this.settings)
    this.settings = settings
  }

  /**
   * Returns the player for `key`. If no player has it, loads `source` into the
   * least recently used player, which pauses whatever it was playing.
   */
  acquire(key: string, source: MediaSource): MediaPlayer {
    if (this.released) throw new Error('This pool was released. Create a new pool instead.')
    this.clock += 1
    const existing = this.slots.find((slot) => slot.key === key)
    if (existing !== undefined) {
      existing.lastUsed = this.clock
      return existing.player
    }
    const oldest = this.slots.reduce((least, slot) => (slot.lastUsed < least.lastUsed ? slot : least))
    oldest.key = key
    oldest.lastUsed = this.clock
    oldest.player.pause()
    oldest.player.replace(source)
    return oldest.player
  }

  /** The player for `key`, or `undefined` if no player has it. Does not count as a use. */
  peek(key: string): MediaPlayer | undefined {
    return this.slots.find((slot) => slot.key === key)?.player
  }

  /** Pauses every player except `player`. */
  pauseOthers(player: MediaPlayer): void {
    for (const slot of this.slots) {
      if (slot.player !== player) slot.player.pause()
    }
  }

  /** Releases every player. The pool cannot be used again. */
  release(): void {
    if (this.released) return
    this.released = true
    for (const slot of this.slots) slot.player.release()
  }
}

/**
 * Creates a {@link MediaPlayerPool} for the lifetime of the calling component and releases it on unmount.
 * `size` is read once. `settings` are applied whenever they change, like `useMediaPlayer` options.
 */
export function useMediaPlayerPool(size: number, settings: MediaPlayerSettings = {}): MediaPlayerPool {
  const latestSettings = useRef(settings)
  latestSettings.current = settings
  const [pool, setPool] = useState(() => new MediaPlayerPool(size, settings))
  useEffect(() => {
    if (pool.isReleased) {
      // A previous cleanup released this pool, for example when an effect ran twice.
      setPool(new MediaPlayerPool(size, latestSettings.current))
      return
    }
    return () => pool.release()
    // `size` is read once.
  }, [pool])
  useEffect(() => {
    if (!pool.isReleased) pool.applySettings(settings)
  })
  return pool
}

/** Creates a {@link MediaPreloader} that cancels its preloads when the calling component unmounts. */
export function useMediaPreloader(): MediaPreloader {
  const [preloader] = useState(() => new MediaPreloader())
  useEffect(() => () => preloader.cancelAll(), [preloader])
  return preloader
}
