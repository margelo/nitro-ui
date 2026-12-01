/// <reference path="./url.d.ts" />

import type { AnimationFrameScheduler, Performance, Timers } from 'nitro-ui-core'

export type { AbortController, AbortSignal, FetchAbortSignal, FetchResponse, Headers, HeadersInit } from 'nitro-networking/installNetworkingGlobals'

declare global {
  /** Set by the bundler for development and release builds. */
  const __DEV__: boolean

  /** Monotonic timing installed by `nitro-ui-runtime`. */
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

  /** Native UTF-8 and UTF-16 decoder provided by Hermes. Pass `{ stream: true }` while decoding chunks. */
  class TextDecoder {
    constructor(label?: string, options?: { fatal?: boolean; ignoreBOM?: boolean })
    readonly encoding: 'utf-8' | 'utf-16le' | 'utf-16be'
    readonly fatal: boolean
    readonly ignoreBOM: boolean
    decode(input?: ArrayBuffer | ArrayBufferView, options?: { stream?: boolean }): string
  }

  /** Native UTF-8 encoder provided by Hermes. */
  class TextEncoder {
    readonly encoding: 'utf-8'
    encode(input?: string): Uint8Array<ArrayBuffer>
    encodeInto(source: string, destination: Uint8Array): { read: number; written: number }
  }

  /** Schedules a callback on the Hermes job queue. */
  var queueMicrotask: (callback: () => void) => void

  /**
   * `process.env` in app code. The bundler inlines `NODE_ENV` and the app's `NITRO_PUBLIC_*` values from its `.env`
   * files at build time, so only `process.env.KEY` reads work. The CLI generates `nitro-env.d.ts` in the app root, which
   * adds the keys the `.env` files define.
   */
  interface NitroProcessEnv {
    readonly NODE_ENV: 'development' | 'production'
    readonly [key: string]: string | undefined
  }

  /** Minimal process shim installed by `nitro-ui-runtime`. */
  var process: {
    env: NitroProcessEnv
  }

  /** Hermes job queue support used by {@link queueMicrotask}. */
  var HermesInternal: {
    /** Enqueues a callback on the Hermes job queue. */
    enqueueJob(callback: () => void): void
  }
}
