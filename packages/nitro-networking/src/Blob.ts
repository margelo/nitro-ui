import { ReadableStream } from 'web-streams-polyfill'

declare class TextEncoder {
  encode(input: string): Uint8Array
}

declare class TextDecoder {
  decode(input: Uint8Array): string
}

// The Hermes compiler warns about a bare `TextDecoder`, a global it doesn't know by name.
declare const globalThis: { TextDecoder: typeof TextDecoder }

export type BlobPart = string | ArrayBuffer | ArrayBufferView | Blob

export interface BlobOptions {
  /** The MIME type. Types with characters outside printable ASCII become an empty string. */
  type?: string
  /** `native` converts line endings in string parts to `\n`. */
  endings?: 'transparent' | 'native'
}

export interface FileOptions extends BlobOptions {
  /** Milliseconds since the Unix epoch. Defaults to the current time. */
  lastModified?: number
}

const adopt = Symbol('adopt')
const noBytes = new Uint8Array(0)

function normalizeType(type: unknown): string {
  const value = String(type)
  if (/[^\x20-\x7e]/.test(value)) return ''
  return value.toLowerCase()
}

/** Resolves a `slice` position against the blob's size. Negative positions count from the end. */
function slicePosition(position: number | undefined, size: number, fallback: number): number {
  if (position === undefined) return fallback
  const index = Math.trunc(position) || 0
  if (index < 0) return Math.max(size + index, 0)
  return Math.min(index, size)
}

/** Wraps bytes that nothing else can change, without copying them. */
export function blobFromBytes(bytes: Uint8Array, type: string): Blob {
  return Blob[adopt](bytes, type)
}

/** Immutable bytes with a MIME type. Use one as a `fetch` body or a `FormData` value. */
export class Blob {
  // Never written after construction, so slices can share it.
  #bytes: Uint8Array = noBytes
  #type = ''

  constructor(parts?: Iterable<BlobPart>, options?: BlobOptions) {
    if (options?.type !== undefined) this.#type = normalizeType(options.type)
    if (parts === undefined) return
    if (typeof parts !== 'object') throw new TypeError('Blob parts must be an iterable object.')
    const convertLineEndings = options?.endings === 'native'
    const encoder = new TextEncoder()
    const chunks: Uint8Array[] = []
    let size = 0
    for (const part of parts) {
      let chunk: Uint8Array
      if (part instanceof Blob) {
        chunk = part.#bytes
      } else if (part instanceof ArrayBuffer) {
        chunk = new Uint8Array(part)
      } else if (ArrayBuffer.isView(part)) {
        chunk = new Uint8Array(part.buffer, part.byteOffset, part.byteLength)
      } else {
        const text = String(part)
        chunk = encoder.encode(convertLineEndings ? text.replace(/\r\n?/g, '\n') : text)
      }
      chunks.push(chunk)
      size += chunk.byteLength
    }
    const bytes = new Uint8Array(size)
    let offset = 0
    for (const chunk of chunks) {
      bytes.set(chunk, offset)
      offset += chunk.byteLength
    }
    this.#bytes = bytes
  }

  static [adopt](bytes: Uint8Array, type: string): Blob {
    const blob = new Blob()
    blob.#bytes = bytes
    blob.#type = normalizeType(type)
    return blob
  }

  get [Symbol.toStringTag](): string { return 'Blob' }
  /** The number of bytes. */
  get size(): number { return this.#bytes.byteLength }
  /** The lowercase MIME type, or an empty string when unknown. */
  get type(): string { return this.#type }

  /** Returns the bytes from `start` up to `end` as a new blob that shares this blob's memory. */
  slice(start?: number, end?: number, contentType?: string): Blob {
    const size = this.#bytes.byteLength
    const from = slicePosition(start, size, 0)
    const to = slicePosition(end, size, size)
    const bytes = this.#bytes.subarray(from, Math.max(to, from))
    return Blob[adopt](bytes, contentType ?? '')
  }

  /** Resolves with a copy of the bytes. */
  arrayBuffer(): Promise<ArrayBuffer> {
    const copy = this.#bytes.slice()
    return Promise.resolve(copy.buffer)
  }

  /** Resolves with a copy of the bytes. */
  bytes(): Promise<Uint8Array> {
    const copy = this.#bytes.slice()
    return Promise.resolve(copy)
  }

  /** Resolves with the bytes decoded as UTF-8. */
  text(): Promise<string> {
    const decoder = new globalThis.TextDecoder()
    const text = decoder.decode(this.#bytes)
    return Promise.resolve(text)
  }

  /** Returns a stream that delivers a copy of the bytes in one chunk. */
  stream(): ReadableStream<Uint8Array> {
    const bytes = this.#bytes
    return new ReadableStream<Uint8Array>({
      start(controller) {
        if (bytes.byteLength > 0) controller.enqueue(bytes.slice())
        controller.close()
      },
    })
  }
}

/** A {@linkcode Blob} with a file name and a modification time. */
export class File extends Blob {
  readonly #name: string
  readonly #lastModified: number

  constructor(parts: Iterable<BlobPart>, name: string, options?: FileOptions) {
    if (arguments.length < 2) throw new TypeError('File requires its parts and a name.')
    super(parts, options)
    this.#name = String(name)
    const lastModified = options?.lastModified === undefined ? Date.now() : Number(options.lastModified)
    this.#lastModified = Number.isFinite(lastModified) ? Math.trunc(lastModified) : 0
  }

  get [Symbol.toStringTag](): string { return 'File' }
  get name(): string { return this.#name }
  /** Milliseconds since the Unix epoch. */
  get lastModified(): number { return this.#lastModified }
}
