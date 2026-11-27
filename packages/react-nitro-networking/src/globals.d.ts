import type { ReadableStream as Stream } from 'web-streams-polyfill'
import type { Headers as RuntimeHeaders, HeadersInit as RuntimeHeadersInit } from './Headers'
import type { fetch as runtimeFetch } from './fetch'
import type { AbortController as RuntimeAbortController, AbortSignal as RuntimeAbortSignal } from './AbortController'

export type { AbortController, AbortSignal, FetchAbortSignal } from './AbortController'
export type { FetchResponse } from './fetch'
export type { Headers, HeadersInit } from './Headers'

export declare function installNetworkingGlobals(): void

declare global {
  type ReadableStream<R = unknown> = Stream<R>
  var ReadableStream: typeof Stream

  type AbortController = RuntimeAbortController
  var AbortController: typeof RuntimeAbortController
  type AbortSignal = RuntimeAbortSignal
  var AbortSignal: typeof RuntimeAbortSignal

  type Headers = RuntimeHeaders
  type HeadersInit = RuntimeHeadersInit
  var Headers: typeof RuntimeHeaders

  /** Fetches a string or URL with native networking and returns lazily readable response data. */
  var fetch: typeof runtimeFetch
}
