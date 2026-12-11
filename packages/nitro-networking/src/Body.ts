import { ReadableStream, type ReadableStreamLike } from 'web-streams-polyfill'
import { Blob, File, blobBytes, blobFromBytes } from './Blob'
import { decodeText, encodeText } from './text'
import { FormData, type FormDataEntryValue } from './FormData'
import { normalizeRequestBody, type RequestBody } from './RequestBody'

declare const URLSearchParams: new (init?: string) => SearchParams

interface SearchParams {
  append(name: string, value: string): void
  forEach(callback: (value: string, name: string) => void): void
  sort(): void
  toString(): string
}

/** The body types the Fetch standard accepts for a Request or Response. */
export type BodyInit = string | ArrayBuffer | ArrayBufferView | Blob | FormData | SearchParams | ReadableStream<Uint8Array>

/** A web stream from another implementation, such as a library's own polyfill. */
function isStreamLike(value: object): value is ReadableStreamLike<Uint8Array> {
  return typeof Reflect.get(value, 'getReader') === 'function'
}

function isSearchParams(value: object): value is SearchParams {
  return typeof URLSearchParams === 'function' && value instanceof URLSearchParams
}

function concatChunks(chunks: readonly Uint8Array[], length: number): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return bytes
}

async function readAll(stream: ReadableStream<Uint8Array>): Promise<Uint8Array<ArrayBuffer>> {
  const reader = stream.getReader()
  const chunks: Uint8Array[] = []
  let length = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    if (!(value instanceof Uint8Array)) throw new TypeError('A body stream chunk must be a Uint8Array.')
    chunks.push(value)
    length += value.byteLength
  }
  return concatChunks(chunks, length)
}

function bufferOf(bytes: Uint8Array): ArrayBuffer {
  const { buffer, byteOffset, byteLength } = bytes
  if (buffer instanceof ArrayBuffer && byteOffset === 0 && byteLength === buffer.byteLength) return buffer
  return bytes.slice().buffer
}

/** What a body's stream reports to the body it belongs to. */
export interface StreamReads {
  /** Called before each read. Throws a TypeError if the body was already read another way. */
  read(): void
  /** Marks the body as used, as cancelling its stream does. False if it was read another way, which must go on. */
  cancel(): boolean
}

/** A body with no reads in progress. Every source but a stream or a native body can be read more than once. */
export interface BodySource {
  /** Creates the stream that `body` returns. */
  stream(reads: StreamReads): ReadableStream<Uint8Array>
  bytes(): Promise<Uint8Array>
  text(): Promise<string>
  json(): Promise<unknown>
  formData?(): FormData
  /** Two sources that read the same bytes, for `clone()`. */
  tee(): [BodySource, BodySource]
  /** The body in the form native networking sends. */
  requestBody(): RequestBody | Promise<RequestBody>
}

function streamOf(read: () => Promise<Uint8Array>, reads: StreamReads): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      reads.read()
      const bytes = await read()
      if (bytes.byteLength > 0) controller.enqueue(bytes)
      controller.close()
    },
    cancel() {
      reads.cancel()
    },
  }, { highWaterMark: 0 })
}

abstract class BufferedSource implements BodySource {
  abstract bytes(): Promise<Uint8Array>
  abstract requestBody(): RequestBody | Promise<RequestBody>

  stream(reads: StreamReads): ReadableStream<Uint8Array> {
    return streamOf(() => this.bytes(), reads)
  }

  text(): Promise<string> {
    return this.bytes().then(decodeText)
  }

  json(): Promise<unknown> {
    return this.text().then((text): unknown => JSON.parse(text))
  }

  tee(): [BodySource, BodySource] {
    return [this, this]
  }
}

class TextSource extends BufferedSource {
  constructor(private readonly value: string) {
    super()
  }

  bytes(): Promise<Uint8Array> {
    return Promise.resolve(encodeText(this.value))
  }

  text(): Promise<string> {
    return Promise.resolve(this.value)
  }

  requestBody(): RequestBody {
    return this.value
  }
}

class BytesSource extends BufferedSource {
  constructor(private readonly value: Uint8Array) {
    super()
  }

  bytes(): Promise<Uint8Array> {
    return Promise.resolve(this.value.slice())
  }

  requestBody(): RequestBody {
    return bufferOf(this.value)
  }
}

class BlobSource extends BufferedSource {
  constructor(private readonly blob: Blob) {
    super()
  }

  bytes(): Promise<Uint8Array> {
    return this.blob.bytes()
  }

  requestBody(): RequestBody {
    return this.blob
  }
}

/** Multipart encoding turns every line break in names and values into CRLF. */
function crlf(value: string): string {
  return value.replace(/\r\n|\r|\n/g, '\r\n')
}

function escapeParameter(value: string): string {
  return crlf(value).replace(/[\r\n"]/g, (character) => {
    if (character === '\r') return '%0D'
    if (character === '\n') return '%0A'
    return '%22'
  })
}

function unescapeParameter(value: string): string {
  return value.replace(/%0D|%0A|%22/gi, (escape) => {
    const code = escape.toUpperCase()
    if (code === '%0D') return '\r'
    if (code === '%0A') return '\n'
    return '"'
  })
}

function copyForm(form: FormData): FormData {
  const copy = new FormData()
  for (const [name, value] of form) copy.append(name, value)
  return copy
}

class FormSource implements BodySource {
  constructor(private readonly form: FormData, readonly boundary: string) {}

  stream(reads: StreamReads): ReadableStream<Uint8Array> {
    return streamOf(() => this.bytes(), reads)
  }

  /** Encodes the form in JavaScript with the boundary its Content-Type names. */
  bytes(): Promise<Uint8Array> {
    const parts: Uint8Array[] = []
    let length = 0
    const push = (bytes: Uint8Array) => {
      parts.push(bytes)
      length += bytes.byteLength
    }
    for (const [name, value] of this.form) {
      let header = `--${this.boundary}\r\nContent-Disposition: form-data; name="${escapeParameter(name)}"`
      if (typeof value === 'string') {
        push(encodeText(`${header}\r\n\r\n${crlf(value)}\r\n`))
      } else if (value instanceof File) {
        header += `; filename="${escapeParameter(value.name)}"\r\nContent-Type: ${value.type || 'application/octet-stream'}\r\n\r\n`
        push(encodeText(header))
        push(blobBytes(value))
        push(encodeText('\r\n'))
      } else {
        return Promise.reject(new TypeError('A form with a file reference can only be sent, not read in JavaScript.'))
      }
    }
    push(encodeText(`--${this.boundary}--\r\n`))
    return Promise.resolve(concatChunks(parts, length))
  }

  text(): Promise<string> {
    return this.bytes().then(decodeText)
  }

  json(): Promise<unknown> {
    return this.text().then((text): unknown => JSON.parse(text))
  }

  /** The form a multipart round trip would produce, without encoding and parsing it. */
  formData(): FormData {
    const copy = new FormData()
    for (const [name, value] of this.form) {
      copy.append(crlf(name), typeof value === 'string' ? crlf(value) : value)
    }
    return copy
  }

  tee(): [BodySource, BodySource] {
    return [this, this]
  }

  requestBody(): RequestBody {
    // Native networking encodes the parts itself and replaces Content-Type with its own boundary.
    return this.form
  }
}

class StreamSource implements BodySource {
  constructor(private readonly source: ReadableStream<Uint8Array>) {}

  stream(): ReadableStream<Uint8Array> {
    return this.source
  }

  bytes(): Promise<Uint8Array> {
    return readAll(this.source)
  }

  text(): Promise<string> {
    return this.bytes().then(decodeText)
  }

  json(): Promise<unknown> {
    return this.text().then((text): unknown => JSON.parse(text))
  }

  tee(): [BodySource, BodySource] {
    const [first, second] = this.source.tee()
    return [new StreamSource(first), new StreamSource(second)]
  }

  /** Native networking sends a complete body, so a stream is read to its end first. */
  requestBody(): Promise<RequestBody> {
    return readAll(this.source).then(bufferOf)
  }
}

/** A React Native body, such as a form with file URIs, that native networking sends as it is. */
class RawSource extends BufferedSource {
  constructor(private readonly value: RequestBody) {
    super()
  }

  async bytes(): Promise<Uint8Array> {
    const normalized = await normalizeRequestBody(this.value)
    const body = normalized.body
    if (typeof body === 'string') return encodeText(body)
    if (body instanceof ArrayBuffer) return new Uint8Array(body)
    if (normalized.bodyFormData !== undefined) throw new TypeError('A React Native form can only be sent, not read in JavaScript.')
    return new Uint8Array(0)
  }

  requestBody(): RequestBody {
    return this.value
  }
}

function rawContentType(value: object): string | null {
  if ('sort' in value && 'append' in value) return 'application/x-www-form-urlencoded;charset=UTF-8'
  const type: unknown = Reflect.get(value, 'type')
  return 'slice' in value && typeof type === 'string' && type !== '' ? type : null
}

function randomBoundary(): string {
  let suffix = ''
  for (let index = 0; index < 24; index++) suffix += Math.floor(Math.random() * 16).toString(16)
  return `----NitroFormBoundary${suffix}`
}

export interface ExtractedBody {
  source: BodySource
  /** The Content-Type the Fetch standard derives from the body, if any. */
  contentType: string | null
}

/**
 * Turns a body into a body source, as the Fetch standard's "extract a body" does.
 * React Native bodies, such as a form with file URIs, are kept as they are for native networking to send.
 */
export function extractBody(init: BodyInit | Exclude<RequestBody, null>): ExtractedBody {
  if (typeof init === 'string') return { source: new TextSource(init), contentType: 'text/plain;charset=UTF-8' }
  if (init instanceof ArrayBuffer) return { source: new BytesSource(new Uint8Array(init.slice(0))), contentType: null }
  if (ArrayBuffer.isView(init)) {
    const view = new Uint8Array(init.buffer, init.byteOffset, init.byteLength)
    return { source: new BytesSource(view.slice()), contentType: null }
  }
  if (init instanceof Blob) return { source: new BlobSource(init), contentType: init.type === '' ? null : init.type }
  if (init instanceof FormData) {
    const boundary = randomBoundary()
    return { source: new FormSource(copyForm(init), boundary), contentType: `multipart/form-data; boundary=${boundary}` }
  }
  if (init instanceof ReadableStream) return { source: new StreamSource(init), contentType: null }
  if (isSearchParams(init)) {
    return { source: new TextSource(init.toString()), contentType: 'application/x-www-form-urlencoded;charset=UTF-8' }
  }
  if (isStreamLike(init)) return { source: new StreamSource(ReadableStream.from(init)), contentType: null }
  return { source: new RawSource(init), contentType: rawContentType(init) }
}

/** The index of `pattern` in `bytes` at or after `from`, or -1. */
function indexOf(bytes: Uint8Array, pattern: Uint8Array, from: number): number {
  const [lead] = pattern
  if (lead === undefined) return from
  const last = bytes.byteLength - pattern.byteLength
  let index = bytes.indexOf(lead, from)
  while (index !== -1 && index <= last) {
    if (matchesAt(bytes, pattern, index)) return index
    index = bytes.indexOf(lead, index + 1)
  }
  return -1
}

function matchesAt(bytes: Uint8Array, pattern: Uint8Array, index: number): boolean {
  for (const [offset, byte] of pattern.entries()) {
    if (bytes[index + offset] !== byte) return false
  }
  return true
}

// Compiled once per parameter name, since a form with many parts reads the same few names.
const parameterPatterns = new Map<string, RegExp>()

function parameter(header: string, name: string): string | undefined {
  let pattern = parameterPatterns.get(name)
  if (pattern === undefined) {
    pattern = new RegExp(`;\\s*${name}\\s*=\\s*(?:"((?:[^"\\\\]|\\\\.)*)"|([^;\\s]+))`, 'i')
    parameterPatterns.set(name, pattern)
  }
  const match = pattern.exec(header)
  if (match === null) return undefined
  return match[1] ?? match[2]
}

function parseMultipart(bytes: Uint8Array, boundary: string): FormData {
  const form = new FormData()
  const delimiter = encodeText(`--${boundary}`)
  const headerEnd = encodeText('\r\n\r\n')
  let start = indexOf(bytes, delimiter, 0)
  if (start === -1) throw new TypeError('The multipart body has no boundary.')
  for (;;) {
    let partStart = start + delimiter.byteLength
    // A boundary followed by `--` closes the body.
    if (bytes[partStart] === 0x2d && bytes[partStart + 1] === 0x2d) return form
    if (bytes[partStart] === 0x0d && bytes[partStart + 1] === 0x0a) partStart += 2
    const next = indexOf(bytes, delimiter, partStart)
    if (next === -1) throw new TypeError('The multipart body is not terminated.')
    // The CRLF before the next boundary belongs to the delimiter, not the part.
    const partEnd = next - 2
    const split = indexOf(bytes, headerEnd, partStart)
    if (split === -1 || split > partEnd) throw new TypeError('A multipart part has no header.')
    const headers = decodeText(bytes.subarray(partStart, split)).split('\r\n')
    const content = bytes.subarray(split + headerEnd.byteLength, Math.max(split + headerEnd.byteLength, partEnd))
    let disposition: string | undefined
    let type = ''
    for (const line of headers) {
      const colon = line.indexOf(':')
      if (colon === -1) continue
      const name = line.slice(0, colon).trim().toLowerCase()
      const value = line.slice(colon + 1).trim()
      if (name === 'content-disposition') disposition = value
      else if (name === 'content-type') type = value
    }
    const field = disposition === undefined ? undefined : parameter(disposition, 'name')
    if (disposition === undefined || field === undefined) throw new TypeError('A multipart part has no field name.')
    const filename = parameter(disposition, 'filename')
    if (filename === undefined) {
      form.append(unescapeParameter(field), decodeText(content))
    } else {
      const blob = blobFromBytes(content.slice(), type)
      form.append(unescapeParameter(field), blob, unescapeParameter(filename))
    }
    start = next
  }
}

/** Parses a body as the Fetch standard's `formData()` does, from its Content-Type. */
export function parseFormData(bytes: Uint8Array, contentType: string | null): FormData {
  const essence = contentType?.split(';')[0]?.trim().toLowerCase()
  if (contentType !== null && essence === 'multipart/form-data') {
    const boundary = parameter(contentType, 'boundary')
    if (boundary === undefined) throw new TypeError('The multipart Content-Type has no boundary.')
    return parseMultipart(bytes, boundary)
  }
  if (essence === 'application/x-www-form-urlencoded') {
    const form = new FormData()
    new URLSearchParams(decodeText(bytes)).forEach((value, name) => form.append(name, value))
    return form
  }
  throw new TypeError('The body is not form data.')
}

function consumed(): TypeError {
  return new TypeError('Body has already been consumed.')
}

/** The state that Request and Response share: one body, read at most once. */
export class Body {
  #source: BodySource | null
  #stream: ReadableStream<Uint8Array> | undefined
  #disturbed = false
  /** Read as a whole or handed to a new request, so its stream has nothing left to read. */
  #taken = false
  readonly #reads: StreamReads = {
    read: () => {
      if (this.#taken) throw consumed()
      this.#disturbed = true
    },
    cancel: () => {
      if (this.#taken) return false
      this.#disturbed = true
      return true
    },
  }

  constructor(source: BodySource | null) {
    this.#source = source
  }

  get stream(): ReadableStream<Uint8Array> | null {
    if (this.#source === null) return null
    this.#stream ??= this.#source.stream(this.#reads)
    return this.#stream
  }

  get used(): boolean {
    // A caller-provided stream is returned as is, so a lock is the only sign that it is being read.
    return this.#disturbed || (this.#source instanceof StreamSource && this.#stream?.locked === true)
  }

  get isNull(): boolean {
    return this.#source === null
  }

  /** Marks the body as read and returns its source, or throws if it can't be read. */
  take(): BodySource | null {
    if (this.#disturbed || this.#stream?.locked === true) throw consumed()
    if (this.#source !== null) {
      this.#disturbed = true
      this.#taken = true
    }
    return this.#source
  }

  read<T>(reader: (source: BodySource) => Promise<T>, empty: () => T): Promise<T> {
    try {
      const source = this.take()
      return source === null ? Promise.resolve(empty()) : reader(source)
    } catch (error) {
      return Promise.reject(error)
    }
  }

  clone(): Body {
    if (this.used || this.#stream?.locked === true) throw consumed()
    if (this.#source === null) return new Body(null)
    // A stream already handed out stays readable. It reads from the first half, which every source but a caller's
    // stream can read again, so it does not need to be teed.
    const [first, second] = this.#source.tee()
    this.#source = first
    if (this.#source instanceof StreamSource) this.#stream = undefined
    return new Body(second)
  }

  arrayBuffer(): Promise<ArrayBuffer> {
    return this.read((source) => source.bytes().then(bufferOf), () => new ArrayBuffer(0))
  }

  bytes(): Promise<Uint8Array> {
    return this.read((source) => source.bytes(), () => new Uint8Array(0))
  }

  text(): Promise<string> {
    return this.read((source) => source.text(), () => '')
  }

  json(): Promise<unknown> {
    return this.read((source) => source.json(), () => JSON.parse(''))
  }

  blob(contentType: string | null): Promise<Blob> {
    const type = contentType ?? ''
    return this.read((source) => source.bytes().then((bytes) => blobFromBytes(bytes, type)), () => new Blob([], { type: type }))
  }

  formData(contentType: string | null): Promise<FormData> {
    return this.read((source) => {
      if (source.formData !== undefined) return Promise.resolve(source.formData())
      return source.bytes().then((bytes) => parseFormData(bytes, contentType))
    }, () => parseFormData(new Uint8Array(0), contentType))
  }
}

export type { FormDataEntryValue }
