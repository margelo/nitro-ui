import { ReadableStream } from 'web-streams-polyfill'
import { decodeText, encodeText } from './text'

export type BlobPart = string | ArrayBuffer | ArrayBufferView | Blob

export interface BlobPropertyBag {
  type?: string
  /** `'native'` converts line breaks in string parts to `\n`, the line ending on iOS and Android. */
  endings?: 'transparent' | 'native'
}

export interface FilePropertyBag extends BlobPropertyBag {
  lastModified?: number
}

/** Lowercases a valid type and drops any other, as the File API specifies. */
function normalizeType(type: string | undefined): string {
  if (type === undefined) return ''
  const value = String(type)
  return /[^\x20-\x7e]/.test(value) ? '' : value.toLowerCase()
}

interface PartBytes {
  bytes: Uint8Array
  /** False when the bytes are a view of a buffer the caller can still change. */
  owned: boolean
}

function partBytes(part: BlobPart, endings: BlobPropertyBag['endings']): PartBytes {
  if (part instanceof Blob) return { bytes: blobBytes(part), owned: true }
  if (part instanceof ArrayBuffer) return { bytes: new Uint8Array(part), owned: false }
  if (ArrayBuffer.isView(part)) return { bytes: new Uint8Array(part.buffer, part.byteOffset, part.byteLength), owned: false }
  const text = endings === 'native' ? String(part).replace(/\r\n?/g, '\n') : String(part)
  return { bytes: encodeText(text), owned: true }
}

function joinParts(parts: readonly PartBytes[]): Uint8Array {
  const [first] = parts
  if (first === undefined) return new Uint8Array(0)
  // A Blob's bytes never change, so a single owned part is shared instead of copied.
  if (parts.length === 1) return first.owned ? first.bytes : first.bytes.slice()
  let length = 0
  for (const part of parts) length += part.bytes.byteLength
  const bytes = new Uint8Array(length)
  let offset = 0
  for (const part of parts) {
    bytes.set(part.bytes, offset)
    offset += part.bytes.byteLength
  }
  return bytes
}

function relativeIndex(value: number | undefined, size: number, fallback: number): number {
  if (value === undefined) return fallback
  const index = Math.trunc(Number(value)) || 0
  return index < 0 ? Math.max(size + index, 0) : Math.min(index, size)
}

const storage = new WeakMap<Blob, Uint8Array>()

/** A Blob's bytes without a copy. Callers must not change them. */
export function blobBytes(blob: Blob): Uint8Array {
  const bytes = storage.get(blob)
  if (bytes === undefined) throw new TypeError('Illegal invocation')
  return bytes
}

/** Wraps bytes the caller hands over and no longer changes. */
export function blobFromBytes(bytes: Uint8Array, type: string): Blob {
  const blob = new Blob(null, { type: type })
  storage.set(blob, bytes)
  return blob
}

/**
 * Immutable bytes with a MIME type, kept in JavaScript memory.
 * Parts are copied once on construction. Slices share those bytes instead of copying them.
 */
export class Blob {
  readonly #type: string

  constructor(parts?: Iterable<BlobPart> | null, options?: BlobPropertyBag) {
    const collected: PartBytes[] = []
    if (parts != null) {
      if (typeof parts !== 'object' || !(Symbol.iterator in parts)) throw new TypeError('Blob parts must be an iterable.')
      for (const part of parts) collected.push(partBytes(part, options?.endings))
    }
    storage.set(this, joinParts(collected))
    this.#type = normalizeType(options?.type)
  }

  get size(): number {
    return blobBytes(this).byteLength
  }

  get type(): string {
    return this.#type
  }

  slice(start?: number, end?: number, contentType?: string): Blob {
    const bytes = blobBytes(this)
    const size = bytes.byteLength
    const from = relativeIndex(start, size, 0)
    const to = relativeIndex(end, size, size)
    return blobFromBytes(bytes.subarray(from, Math.max(from, to)), normalizeType(contentType))
  }

  arrayBuffer(): Promise<ArrayBuffer> {
    return Promise.resolve(blobBytes(this).slice().buffer)
  }

  bytes(): Promise<Uint8Array<ArrayBuffer>> {
    return Promise.resolve(blobBytes(this).slice())
  }

  text(): Promise<string> {
    return Promise.resolve(decodeText(blobBytes(this)))
  }

  stream(): ReadableStream<Uint8Array> {
    const bytes = blobBytes(this)
    return new ReadableStream<Uint8Array>({
      start(controller) {
        if (bytes.byteLength > 0) controller.enqueue(bytes.slice())
        controller.close()
      },
    })
  }

  get [Symbol.toStringTag](): string {
    return 'Blob'
  }
}

export class File extends Blob {
  readonly #name: string
  readonly #lastModified: number

  constructor(parts: Iterable<BlobPart>, name: string, options?: FilePropertyBag) {
    if (arguments.length < 2) throw new TypeError('File requires parts and a name.')
    super(parts, options)
    this.#name = String(name)
    const lastModified = options?.lastModified
    this.#lastModified = lastModified === undefined ? Date.now() : Math.trunc(Number(lastModified)) || 0
  }

  get name(): string {
    return this.#name
  }

  get lastModified(): number {
    return this.#lastModified
  }

  get webkitRelativePath(): string {
    return ''
  }

  get [Symbol.toStringTag](): string {
    return 'File'
  }
}
