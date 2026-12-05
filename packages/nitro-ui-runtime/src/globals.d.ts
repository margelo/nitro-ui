/// <reference path="./url.d.ts" />

import type { AnimationFrameScheduler, Performance } from 'nitro-ui-core'

export type { AbortController, AbortSignal, FetchAbortSignal, FetchResponse, Headers, HeadersInit } from 'nitro-networking/installNetworkingGlobals'

declare global {
  /** Set by the bundler for development and release builds. */
  const __DEV__: boolean

  /** Monotonic timing installed by `nitro-ui-runtime`. */
  var performance: Pick<Performance, 'now' | 'timeOrigin'>

  /** Schedules a callback after the given delay in milliseconds, or 0 when omitted. Returns a numeric timer ID. */
  var setTimeout: (callback: () => void, ms?: number) => number
  /** Cancels a timeout or interval by its numeric ID. `undefined` is ignored. */
  var clearTimeout: (timeoutId: number | undefined) => void
  /** Schedules a repeating callback with the given delay in milliseconds, or 0 when omitted. */
  var setInterval: (callback: () => void, ms?: number) => number
  /** Cancels an interval or timeout by its numeric ID. `undefined` is ignored. */
  var clearInterval: (intervalId: number | undefined) => void

  /** Schedules a callback on an upcoming display refresh. Returns a numeric request ID. */
  var requestAnimationFrame: AnimationFrameScheduler['requestAnimationFrame']
  /** Cancels a pending animation frame callback by its numeric ID. `undefined` is ignored. */
  var cancelAnimationFrame: (id: number | undefined) => void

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
   * Receives errors that nothing else caught, in React Native's shape. The default handler logs them with
   * `console.error`. Errors thrown by timer, animation frame and microtask callbacks reach it with `isFatal: false`,
   * and errors that unmount a React root with `isFatal: true`.
   */
  var ErrorUtils: {
    /** Replaces the global handler. */
    setGlobalHandler(handler: (error: unknown, isFatal: boolean) => void): void
    /** Returns the current global handler, so a new one can call it. */
    getGlobalHandler(): (error: unknown, isFatal: boolean) => void
    /** Passes an error to the global handler with `isFatal: false`. If the handler throws, both errors are logged. */
    reportError(error: unknown): void
    /** Passes an error to the global handler with `isFatal: true`. If the handler throws, both errors are logged. */
    reportFatalError(error: unknown): void
  }

  /** Minimal process shim installed by `nitro-ui-runtime`. */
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
