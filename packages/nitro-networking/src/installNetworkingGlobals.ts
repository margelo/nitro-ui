import { ByteLengthQueuingStrategy, CountQueuingStrategy, ReadableStream, TransformStream, WritableStream } from 'web-streams-polyfill'
import { AbortController, AbortSignal } from './AbortController'
import { Blob, File } from './Blob'
import { fetch } from './fetch'
import { FormData } from './FormData'
import { Headers } from './Headers'
import { TextDecoderStream, TextEncoderStream } from './TextStreams'

export type {
  AbortController,
  AbortSignal,
  Blob,
  BlobPart,
  BlobPropertyBag,
  FetchAbortSignal,
  FetchResponse,
  File,
  FilePropertyBag,
  FormData,
  FormDataEntryValue,
  FormDataFileReference,
  Headers,
  HeadersInit,
  TextDecoderStream,
  TextEncoderStream,
} from './globals'

export function installNetworkingGlobals(): void {
  globalThis.AbortController = AbortController
  globalThis.AbortSignal = AbortSignal
  globalThis.Headers = Headers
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
}
