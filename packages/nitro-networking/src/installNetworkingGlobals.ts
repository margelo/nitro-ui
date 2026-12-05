import { ReadableStream } from 'web-streams-polyfill'
import { AbortController, AbortSignal } from './AbortController'
import { Blob, File } from './Blob'
import { fetch } from './fetch'
import { FormData } from './FormData'
import { Headers } from './Headers'

export type { AbortController, AbortSignal, Blob, BlobOptions, BlobPart, FetchAbortSignal, FetchResponse, File, FileOptions, FileReference, FormData, FormDataEntryValue, Headers, HeadersInit } from './globals'

export function installNetworkingGlobals(): void {
  globalThis.AbortController = AbortController
  globalThis.AbortSignal = AbortSignal
  globalThis.Blob = Blob
  globalThis.File = File
  globalThis.FormData = FormData
  globalThis.Headers = Headers
  globalThis.fetch = fetch
  globalThis.ReadableStream = ReadableStream
}
