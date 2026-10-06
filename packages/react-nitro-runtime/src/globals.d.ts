import type { AnimationFrameScheduler, Performance, Timers } from 'react-nitro-core'
import type { Networking } from 'react-nitro-networking'

declare global {
  /** Monotonic timing installed by `react-nitro-runtime`. */
  var performance: Pick<Performance, 'now' | 'timeOrigin'>

  /** Schedules a callback after the given delay in milliseconds. Returns a numeric timer ID. */
  var setTimeout: Timers['setTimeout']
  /** Cancels a timeout or interval by its numeric ID. */
  var clearTimeout: Timers['clearTimeout']
  /** Schedules a repeating callback with the given delay in milliseconds. */
  var setInterval: Timers['setInterval']
  /** Cancels an interval or timeout by its numeric ID. */
  var clearInterval: Timers['clearInterval']

  /** Fetches a string URL and returns a native response. Request options are not supported. */
  var fetch: typeof Networking.fetch

  /** Schedules a callback on an upcoming display refresh. Returns a numeric request ID. */
  var requestAnimationFrame: AnimationFrameScheduler['requestAnimationFrame']
  /** Cancels a pending animation frame callback. */
  var cancelAnimationFrame: AnimationFrameScheduler['cancelAnimationFrame']

  /** Writes formatted values to the native system log. */
  var console: {
    /** Writes an informational message. */
    log(...data: unknown[]): void
    /** Writes a debug message. */
    debug(...data: unknown[]): void
    /** Writes an informational message. */
    info(...data: unknown[]): void
    /** Writes a warning message. */
    warn(...data: unknown[]): void
    /** Writes an error message. */
    error(...data: unknown[]): void
  }

  /** Schedules a callback on the Hermes job queue. */
  var queueMicrotask: (callback: () => void) => void

  var __DEV__: boolean

  /** Minimal process shim installed by `react-nitro-runtime`. */
  var process: {
    /** Environment selected by the bundler. */
    env: { NODE_ENV: "development" | "production" }
  }

  /** Hermes job queue support used by {@link queueMicrotask}. */
  var HermesInternal: {
    /** Enqueues a callback on the Hermes job queue. */
    enqueueJob(callback: () => void): void
  }
}
