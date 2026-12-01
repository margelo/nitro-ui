import { useEffect, useRef, useState } from 'react'
import { MediaPlayer } from './specs/MediaPlayer.nitro'
import type { MediaSource } from './specs/MediaSource'

/** A source, a URL string as shorthand for `{ uri }`, or `undefined` for no source. */
export type MediaSourceInput = MediaSource | string | undefined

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
}

export function toMediaSource(input: MediaSourceInput): MediaSource | undefined {
  return typeof input === 'string' ? { uri: input } : input
}

function sourceKey(source: MediaSource | undefined): string {
  return source === undefined ? '' : JSON.stringify(source)
}

function load(player: MediaPlayer, source: MediaSource | undefined, autoPlay: boolean | undefined): void {
  player.replace(source)
  if (source !== undefined && autoPlay === true) player.play()
}

function createPlayer(source: MediaSource | undefined, options: MediaPlayerOptions): MediaPlayer {
  const player = new MediaPlayer()
  applySettings(player, options, {})
  load(player, source, options.autoPlay)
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
 * @param source What to play. Changing it replaces the source on the same player.
 * @param options Settings applied whenever they change.
 *
 * @example
 * ```tsx
 * const player = useMediaPlayer('https://example.com/clip.m3u8', { autoPlay: true, loop: true })
 * return <VideoView player={player} layout={{ width: '100%', aspectRatio: 16 / 9 }} />
 * ```
 */
export function useMediaPlayer(input: MediaSourceInput, options: MediaPlayerOptions = {}): MediaPlayer {
  const source = toMediaSource(input)
  const key = sourceKey(source)
  const latest = useRef({ source: source, options: options })
  latest.current = { source: source, options: options }

  const [handle, setHandle] = useState<PlayerHandle>(() => ({ player: createPlayer(source, options), released: false }))
  const loadedKey = useRef(key)
  const appliedOptions = useRef(options)

  useEffect(() => {
    if (handle.released) {
      // A previous cleanup released this player, for example when an effect ran twice.
      const { source: currentSource, options: currentOptions } = latest.current
      loadedKey.current = sourceKey(currentSource)
      appliedOptions.current = currentOptions
      setHandle({ player: createPlayer(currentSource, currentOptions), released: false })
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
    const { source: currentSource, options: currentOptions } = latest.current
    load(handle.player, currentSource, currentOptions.autoPlay)
  }, [handle, key])

  return handle.player
}
