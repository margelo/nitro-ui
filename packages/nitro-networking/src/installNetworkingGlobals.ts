import { ByteLengthQueuingStrategy, CountQueuingStrategy, ReadableStream, TransformStream, WritableStream } from 'web-streams-polyfill'
import { AbortController, AbortSignal } from './AbortController'
import { Blob, File } from './Blob'
import { fetch } from './fetch'
import { FormData } from './FormData'
import { Headers } from './Headers'
import { Request } from './Request'
import { Response } from './Response'
import { TextDecoderStream, TextEncoderStream } from './TextStreams'
import { XMLHttpRequest, XMLHttpRequestUpload } from './XMLHttpRequest'

export type {
  AbortController,
  AbortSignal,
  Blob,
  BlobPart,
  BlobPropertyBag,
  BodyInit,
  FetchAbortSignal,
  FetchOptions,
  FetchResponse,
  File,
  FilePropertyBag,
  FormData,
  FormDataEntryValue,
  FormDataFileReference,
  Headers,
  HeadersInit,
  ProgressEvent,
  Request,
  RequestInfo,
  RequestInit,
  Response,
  ResponseInit,
  TextDecoderStream,
  TextEncoderStream,
  XMLHttpRequest,
  XMLHttpRequestBodyInit,
  XMLHttpRequestResponseType,
  XMLHttpRequestUpload,
} from './globals'

export function installNetworkingGlobals(): void {
  globalThis.AbortController = AbortController
  globalThis.AbortSignal = AbortSignal
  globalThis.Headers = Headers
  globalThis.Request = Request
  globalThis.Response = Response
  globalThis.fetch = fetch
  globalThis.Blob = Blob
  globalThis.File = File
  globalThis.FormData = FormData
  globalThis.ReadableStream = ReadableStream
  globalThis.WritableStream = WritableStream
  globalThis.TransformStream = TransformStream
  globalThis.ByteLengthQueuingStrategy = ByteLengthQueuingStrategy
  globalThis.CountQueuingStrategy = CountQueuingStrategy
  globalThis.TextDecoderStream = TextDecoderStream
  globalThis.TextEncoderStream = TextEncoderStream
  globalThis.XMLHttpRequest = XMLHttpRequest
  globalThis.XMLHttpRequestUpload = XMLHttpRequestUpload
}
