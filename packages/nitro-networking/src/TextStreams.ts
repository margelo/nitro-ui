import { TransformStream, type ReadableStream, type WritableStream } from 'web-streams-polyfill'
import { encodeText } from './text'

interface TextDecoderOptions {
  fatal?: boolean
  ignoreBOM?: boolean
}

declare class TextDecoder {
  constructor(label?: string, options?: TextDecoderOptions)
  readonly encoding: string
  readonly fatal: boolean
  readonly ignoreBOM: boolean
  decode(input?: ArrayBuffer | ArrayBufferView, options?: { stream?: boolean }): string
}

type BufferSource = ArrayBuffer | ArrayBufferView

/** Decodes a stream of bytes into strings with Hermes' native TextDecoder. */
export class TextDecoderStream {
  readonly #decoder: TextDecoder
  readonly #transform: TransformStream<BufferSource, string>

  constructor(label = 'utf-8', options?: TextDecoderOptions) {
    const decoder = new TextDecoder(label, options)
    this.#decoder = decoder
    this.#transform = new TransformStream<BufferSource, string>({
      transform(chunk, controller) {
        if (!(chunk instanceof ArrayBuffer) && !ArrayBuffer.isView(chunk)) throw new TypeError('TextDecoderStream only accepts bytes.')
        const text = decoder.decode(chunk, { stream: true })
        if (text !== '') controller.enqueue(text)
      },
      flush(controller) {
        const text = decoder.decode()
        if (text !== '') controller.enqueue(text)
      },
    })
  }

  get encoding(): string { return this.#decoder.encoding }
  get fatal(): boolean { return this.#decoder.fatal }
  get ignoreBOM(): boolean { return this.#decoder.ignoreBOM }
  get readable(): ReadableStream<string> { return this.#transform.readable }
  get writable(): WritableStream<BufferSource> { return this.#transform.writable }

  get [Symbol.toStringTag](): string {
    return 'TextDecoderStream'
  }
}

function isHighSurrogate(code: number): boolean {
  return code >= 0xd800 && code <= 0xdbff
}

/** Encodes a stream of strings as UTF-8 bytes. */
export class TextEncoderStream {
  readonly #transform: TransformStream<string, Uint8Array>

  constructor() {
    // A surrogate pair can be split across two chunks, so a trailing high surrogate waits for the next chunk.
    let pending = ''
    this.#transform = new TransformStream<string, Uint8Array>({
      transform(chunk, controller) {
        let text = pending + String(chunk)
        pending = ''
        if (text !== '' && isHighSurrogate(text.charCodeAt(text.length - 1))) {
          pending = text.slice(-1)
          text = text.slice(0, -1)
        }
        if (text !== '') controller.enqueue(encodeText(text))
      },
      flush(controller) {
        // A lone surrogate encodes as U+FFFD, as TextEncoder does.
        if (pending !== '') controller.enqueue(encodeText(pending))
      },
    })
  }

  get encoding(): 'utf-8' { return 'utf-8' }
  get readable(): ReadableStream<Uint8Array> { return this.#transform.readable }
  get writable(): WritableStream<string> { return this.#transform.writable }

  get [Symbol.toStringTag](): string {
    return 'TextEncoderStream'
  }
}
