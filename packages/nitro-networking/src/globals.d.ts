import type {
  ByteLengthQueuingStrategy as StreamByteLengthQueuingStrategy,
  CountQueuingStrategy as StreamCountQueuingStrategy,
  ReadableStream as Stream,
  TransformStream as StreamTransform,
  WritableStream as StreamWritable,
} from 'web-streams-polyfill'
import type { AbortController as RuntimeAbortController, AbortSignal as RuntimeAbortSignal } from './AbortController'
import type { Blob as RuntimeBlob, File as RuntimeFile } from './Blob'
import type { fetch as runtimeFetch } from './fetch'
import type { FormData as RuntimeFormData } from './FormData'
import type { Headers as RuntimeHeaders, HeadersInit as RuntimeHeadersInit } from './Headers'
import type { Request as RuntimeRequest, RequestInfo as RuntimeRequestInfo, RequestInit as RuntimeRequestInit } from './Request'
import type { Response as RuntimeResponse, ResponseInit as RuntimeResponseInit } from './Response'
import type { BodyInit as RuntimeBodyInit } from './Body'
import type { TextDecoderStream as RuntimeTextDecoderStream, TextEncoderStream as RuntimeTextEncoderStream } from './TextStreams'
import type {
  ProgressEvent as RuntimeProgressEvent,
  XMLHttpRequest as RuntimeXMLHttpRequest,
  XMLHttpRequestBodyInit as RuntimeXMLHttpRequestBodyInit,
  XMLHttpRequestResponseType as RuntimeXMLHttpRequestResponseType,
  XMLHttpRequestUpload as RuntimeXMLHttpRequestUpload,
} from './XMLHttpRequest'

export type { AbortController, AbortSignal, FetchAbortSignal } from './AbortController'
export type { Blob, BlobPart, BlobPropertyBag, File, FilePropertyBag } from './Blob'
export type { BodyInit } from './Body'
export type { FetchOptions, FetchResponse } from './fetch'
export type { FormData, FormDataEntryValue, FormDataFileReference } from './FormData'
export type { Headers, HeadersInit } from './Headers'
export type { Request, RequestInfo, RequestInit } from './Request'
export type { Response, ResponseInit } from './Response'
export type { TextDecoderStream, TextEncoderStream } from './TextStreams'
export type { ProgressEvent, XMLHttpRequest, XMLHttpRequestBodyInit, XMLHttpRequestResponseType, XMLHttpRequestUpload } from './XMLHttpRequest'

export declare function installNetworkingGlobals(): void

declare global {
  type ReadableStream<R = unknown> = Stream<R>
  var ReadableStream: typeof Stream
  type WritableStream<W = unknown> = StreamWritable<W>
  var WritableStream: typeof StreamWritable
  type TransformStream<I = unknown, O = unknown> = StreamTransform<I, O>
  var TransformStream: typeof StreamTransform
  type ByteLengthQueuingStrategy = StreamByteLengthQueuingStrategy
  var ByteLengthQueuingStrategy: typeof StreamByteLengthQueuingStrategy
  type CountQueuingStrategy = StreamCountQueuingStrategy
  var CountQueuingStrategy: typeof StreamCountQueuingStrategy
  type TextDecoderStream = RuntimeTextDecoderStream
  var TextDecoderStream: typeof RuntimeTextDecoderStream
  type TextEncoderStream = RuntimeTextEncoderStream
  var TextEncoderStream: typeof RuntimeTextEncoderStream

  type AbortController = RuntimeAbortController
  var AbortController: typeof RuntimeAbortController
  type AbortSignal = RuntimeAbortSignal
  var AbortSignal: typeof RuntimeAbortSignal

  // @types/react declares empty Blob and FormData interfaces for apps without DOM types. A type alias of the same name
  // clashes with them, and with skipLibCheck TypeScript then drops the global silently, so these merge with them instead.
  interface Blob extends RuntimeBlob {}
  var Blob: typeof RuntimeBlob
  type File = RuntimeFile
  var File: typeof RuntimeFile
  interface FormData extends RuntimeFormData {}
  var FormData: typeof RuntimeFormData

  type Headers = RuntimeHeaders
  type HeadersInit = RuntimeHeadersInit
  var Headers: typeof RuntimeHeaders

  type BodyInit = RuntimeBodyInit
  type RequestInfo = RuntimeRequestInfo
  type RequestInit = RuntimeRequestInit
  type Request = RuntimeRequest
  var Request: typeof RuntimeRequest
  type ResponseInit = RuntimeResponseInit
  type Response = RuntimeResponse
  var Response: typeof RuntimeResponse

  /** Fetches a URL or Request with native networking and returns lazily readable response data. */
  var fetch: typeof runtimeFetch

  type ProgressEvent = RuntimeProgressEvent
  type XMLHttpRequestBodyInit = RuntimeXMLHttpRequestBodyInit
  type XMLHttpRequestResponseType = RuntimeXMLHttpRequestResponseType
  type XMLHttpRequest = RuntimeXMLHttpRequest
  /** Asynchronous XMLHttpRequest on native networking, for libraries that have no fetch transport. */
  var XMLHttpRequest: typeof RuntimeXMLHttpRequest
  type XMLHttpRequestUpload = RuntimeXMLHttpRequestUpload
  var XMLHttpRequestUpload: typeof RuntimeXMLHttpRequestUpload
}
