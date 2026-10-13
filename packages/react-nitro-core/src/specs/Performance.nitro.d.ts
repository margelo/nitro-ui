import { iOS, type HybridObject } from 'nitro-modules'

/**
 * Measures elapsed time using a monotonic clock.
 * @see {@link Performance.now}
 */
@iOS({
  language: 'swift',
  implementation: {
    module: 'ReactNitroCore',
    className: 'HybridPerformance',
  },
})
export declare class Performance extends HybridObject {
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
