import { useEffect, useRef, useState } from 'react'
import { MediaPlayer } from './specs/MediaPlayer.nitro'
import type { AudioMixingMode, MediaSource } from './specs/MediaSource'

/**
 * What a player plays: a source, a URL string as shorthand for `{ uri }`, a queue of sources,
 * or `undefined` for nothing.
 */
export type MediaSourceInput = MediaSource | string | readonly MediaSource[] | undefined

/**
 * Settings for {@linkcode useMediaPlayer}. Each one is applied when it changes, like a prop.
 * Leaving one out, or changing it to `undefined`, applies its default.
 */
export interface MediaPlayerOptions {
  /** Plays each source as soon as the player gets it. Defaults to `false`. */
  autoPlay?: boolean
  /** Defaults to `false`. */
  loop?: boolean
  /** Defaults to `false`. */
  muted?: boolean
  /** From `0` to `1`. Defaults to `1`. */
  volume?: number
  /** Defaults to `1`. */
  playbackRate?: number
  /** Defaults to `true`. */
  preservesPitch?: boolean
  /** How often time listeners run while playing, in seconds. Defaults to `0.25`. */
  timeUpdateInterval?: number
  /** Keeps playing in the background. Defaults to `false`. See `MediaPlayer.staysActiveInBackground`. */
  staysActiveInBackground?: boolean
  /** Shows lock screen controls while playing. Defaults to `false`. See `MediaPlayer.showNowPlayingNotification`. */
  showNowPlayingNotification?: boolean
  /** Defaults to `'auto'`. */
  audioMixingMode?: AudioMixingMode
}

/** Applies the settings that differ from `previous`. Pass `{}` as `previous` for a new player. */
function applySettings(player: MediaPlayer, options: MediaPlayerOptions, previous: MediaPlayerOptions): void {
  if (options.loop !== previous.loop) player.loop = options.loop ?? false
  if (options.muted !== previous.muted) player.muted = options.muted ?? false
  if (options.volume !== previous.volume) player.volume = options.volume ?? 1
  if (options.playbackRate !== previous.playbackRate) player.playbackRate = options.playbackRate ?? 1
  if (options.preservesPitch !== previous.preservesPitch) player.preservesPitch = options.preservesPitch ?? true
  if (options.timeUpdateInterval !== previous.timeUpdateInterval) {
    player.timeUpdateInterval = options.timeUpdateInterval ?? 0.25
  }
  if (options.staysActiveInBackground !== previous.staysActiveInBackground) {
    player.staysActiveInBackground = options.staysActiveInBackground ?? false
  }
  if (options.showNowPlayingNotification !== previous.showNowPlayingNotification) {
    player.showNowPlayingNotification = options.showNowPlayingNotification ?? false
  }
  if (options.audioMixingMode !== previous.audioMixingMode) {
    player.audioMixingMode = options.audioMixingMode ?? 'auto'
  }
}

function toQueue(input: MediaSourceInput): MediaSource[] {
  if (input === undefined) return []
  if (typeof input === 'string') return [{ uri: input }]
  if (isQueue(input)) return [...input]
  return [input]
}

function isQueue(input: MediaSource | readonly MediaSource[]): input is readonly MediaSource[] {
  return Array.isArray(input)
}

function load(player: MediaPlayer, queue: MediaSource[], autoPlay: boolean | undefined): void {
  player.setQueue(queue)
  if (queue.length > 0 && autoPlay === true) player.play()
}

function createPlayer(queue: MediaSource[], options: MediaPlayerOptions): MediaPlayer {
  const player = new MediaPlayer()
  applySettings(player, options, {})
  load(player, queue, options.autoPlay)
  return player
}

type PlayerHandle = {
  player: MediaPlayer
  released: boolean
}

/**
 * Creates a {@linkcode MediaPlayer} that lives as long as the calling component,
 * and releases it on unmount.
 *
 * @param source What to play. Changing it loads the new source or queue on the same player.
 * @param options Settings applied whenever they change.
 *
 * @example
 * ```tsx
 * const player = useMediaPlayer('https://example.com/clip.m3u8', { autoPlay: true, loop: true })
 * return <VideoView player={player} layout={{ width: '100%', aspectRatio: 16 / 9 }} />
 * ```
 */
export function useMediaPlayer(source: MediaSourceInput, options: MediaPlayerOptions = {}): MediaPlayer {
  const queue = toQueue(source)
  const key = JSON.stringify(queue)
  const latest = useRef({ queue: queue, options: options })
  latest.current = { queue: queue, options: options }

  const [handle, setHandle] = useState<PlayerHandle>(() => ({ player: createPlayer(queue, options), released: false }))
  const loadedKey = useRef(key)
  const appliedOptions = useRef(options)

  useEffect(() => {
    if (handle.released) {
      // A previous cleanup released this player, for example when an effect ran twice.
      const { queue: currentQueue, options: currentOptions } = latest.current
      loadedKey.current = JSON.stringify(currentQueue)
      appliedOptions.current = currentOptions
      setHandle({ player: createPlayer(currentQueue, currentOptions), released: false })
      return
    }
    return () => {
      handle.released = true
      handle.player.release()
    }
  }, [handle])

  useEffect(() => {
    if (handle.released) return
    applySettings(handle.player, options, appliedOptions.current)
    appliedOptions.current = options
  })

  useEffect(() => {
    if (handle.released || loadedKey.current === key) return
    loadedKey.current = key
    const { queue: currentQueue, options: currentOptions } = latest.current
    load(handle.player, currentQueue, currentOptions.autoPlay)
  }, [handle, key])

  return handle.player
}
