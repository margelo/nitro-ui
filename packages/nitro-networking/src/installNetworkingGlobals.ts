import { ByteLengthQueuingStrategy, CountQueuingStrategy, ReadableStream, TransformStream, WritableStream } from 'web-streams-polyfill'
import { AbortController, AbortSignal } from './AbortController'
import { fetch } from './fetch'
import { Headers } from './Headers'
import { TextDecoderStream, TextEncoderStream } from './TextStreams'

export type {
  AbortController,
  AbortSignal,
  FetchAbortSignal,
  FetchResponse,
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
  globalThis.ReadableStream = ReadableStream
  globalThis.WritableStream = WritableStream
  globalThis.TransformStream = TransformStream
  globalThis.ByteLengthQueuingStrategy = ByteLengthQueuingStrategy
  globalThis.CountQueuingStrategy = CountQueuingStrategy
  globalThis.TextDecoderStream = TextDecoderStream
  globalThis.TextEncoderStream = TextEncoderStream
}
