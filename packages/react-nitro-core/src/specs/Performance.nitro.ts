import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/Performance'

/**
 * Measures elapsed time using a monotonic clock.
 * @see {@link Performance.now}
 */
@Android({
  language: 'c++',
  implementation: {
    className: 'HybridPerformance',
    include: '<ReactNitroCore/HybridPerformance.hpp>',
  },
})
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridPerformance',
  },
})
export declare class Performance extends HybridObject {
  public constructor()

  /**
   * This object's creation time, in milliseconds since the Unix epoch.
   * Remains fixed even if the system clock changes.
   * Add {@link Performance.now} to express a measurement relative to the epoch.
   */
  readonly timeOrigin: number

  /**
   * Returns fractional milliseconds elapsed since {@link Performance.timeOrigin}.
   * Includes time spent asleep and is unaffected by system clock adjustments.
   */
  now(): number
}
