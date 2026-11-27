/// <reference path="./url.d.ts" />

import type { AnimationFrameScheduler, Performance, Timers } from 'react-nitro-core'

export type { AbortController, AbortSignal, FetchAbortSignal, FetchResponse, Headers, HeadersInit } from 'react-nitro-networking/installNetworkingGlobals'

declare global {
  /** Set by the bundler for development and release builds. */
  const __DEV__: boolean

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

  /** Schedules a callback on an upcoming display refresh. Returns a numeric request ID. */
  var requestAnimationFrame: AnimationFrameScheduler['requestAnimationFrame']
  /** Cancels a pending animation frame callback. */
  var cancelAnimationFrame: AnimationFrameScheduler['cancelAnimationFrame']

  /** Writes formatted values to the native system log. */
  var console: {
    /** Writes an assertion error when the condition is falsy. */
    assert(condition?: unknown, ...data: unknown[]): void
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

  /** Minimal process shim installed by `react-nitro-runtime`. */
  var process: {
    /** The runtime's environment string. */
    env: string
  }

  /** Hermes job queue support used by {@link queueMicrotask}. */
  var HermesInternal: {
    /** Enqueues a callback on the Hermes job queue. */
    enqueueJob(callback: () => void): void
  }
}
