import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/Timers'

/**
 * Schedules one-shot and repeating timers.
 * Pending work is cancelled when this object is disposed.
 * @see {@link Timers.setTimeout}
 */
@Android({
  language: 'kotlin',
  implementation: { className: 'HybridTimers' },
})
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridTimers',
  },
})
export declare class Timers extends HybridObject {
  public constructor()

  /**
   * Schedules a callback once after `ms` milliseconds.
   * Non-finite, negative, or greater-than-32-bit delays become zero.
   * @returns An ID for {@link Timers.clearTimeout}.
   */
  setTimeout(callback: () => void, ms: number): number

  /** Cancels a timeout or interval. Unknown IDs are ignored. */
  clearTimeout(id: number): void

  /**
   * Schedules a repeating callback, first delivered after `ms` milliseconds.
   * Uses the same delay normalization as {@link Timers.setTimeout},
   * with a minimum interval of one millisecond.
   * @returns An ID for {@link Timers.clearInterval}.
   */
  setInterval(callback: () => void, ms: number): number

  /** Cancels an interval or timeout. Unknown IDs are ignored. */
  clearInterval(id: number): void
}
