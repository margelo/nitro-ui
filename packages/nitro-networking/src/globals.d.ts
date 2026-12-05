import type { ReadableStream as Stream } from 'web-streams-polyfill'
import type { Headers as RuntimeHeaders, HeadersInit as RuntimeHeadersInit } from './Headers'
import type { fetch as runtimeFetch } from './fetch'
import type { AbortController as RuntimeAbortController, AbortSignal as RuntimeAbortSignal } from './AbortController'
import type { Blob as RuntimeBlob, BlobPart as RuntimeBlobPart, File as RuntimeFile } from './Blob'
import type { FormData as RuntimeFormData, FormDataEntryValue as RuntimeFormDataEntryValue } from './FormData'

export type { AbortController, AbortSignal, FetchAbortSignal } from './AbortController'
export type { Blob, BlobOptions, BlobPart, File, FileOptions } from './Blob'
export type { FetchResponse } from './fetch'
export type { FormData, FormDataEntryValue } from './FormData'
export type { Headers, HeadersInit } from './Headers'
export type { FileReference } from './RequestBody'

export declare function installNetworkingGlobals(): void

declare global {
  type ReadableStream<R = unknown> = Stream<R>
  var ReadableStream: typeof Stream

  type AbortController = RuntimeAbortController
  var AbortController: typeof RuntimeAbortController
  type AbortSignal = RuntimeAbortSignal
  var AbortSignal: typeof RuntimeAbortSignal

  type Blob = RuntimeBlob
  type BlobPart = RuntimeBlobPart
  var Blob: typeof RuntimeBlob
  type File = RuntimeFile
  var File: typeof RuntimeFile

  type FormData = RuntimeFormData
  type FormDataEntryValue = RuntimeFormDataEntryValue
  var FormData: typeof RuntimeFormData

  type Headers = RuntimeHeaders
  type HeadersInit = RuntimeHeadersInit
  var Headers: typeof RuntimeHeaders

  /** Fetches a string or URL with native networking and returns lazily readable response data. */
  var fetch: typeof runtimeFetch
}
