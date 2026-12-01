import { ReadableStream } from 'web-streams-polyfill'
import { AbortController, AbortSignal } from './AbortController'
import { fetch } from './fetch'
import { Headers } from './Headers'

export type { AbortController, AbortSignal, FetchAbortSignal, FetchResponse, Headers, HeadersInit } from './globals'

export function installNetworkingGlobals(): void {
  globalThis.AbortController = AbortController
  globalThis.AbortSignal = AbortSignal
  globalThis.Headers = Headers
  globalThis.fetch = fetch
  globalThis.ReadableStream = ReadableStream
}
