import EventTarget, { type Event } from 'event-target-shim'
import { AbortController, fetchCancellation, type FetchCancellationGroup } from './AbortController'
import { blobFromBytes } from './Blob'
import { extractBody, type BodyInit } from './Body'
import { Headers } from './Headers'
import { Networking } from './Networking'
import type { RequestBody } from './RequestBody'
import { RequestMethod } from './specs/Networking.nitro'
import type { Response as NativeResponse } from './specs/Response.nitro'

declare function setTimeout(callback: () => void, delay: number): number
declare function clearTimeout(id: number): void

declare class TextDecoder {
  decode(input?: ArrayBuffer | ArrayBufferView, options?: { stream?: boolean }): string
}

declare const URL: new (input: string) => { href: string, username: string, password: string }

export type XMLHttpRequestResponseType = '' | 'arraybuffer' | 'blob' | 'document' | 'json' | 'text'

/** A body `send()` accepts: a Fetch body other than a stream, or a React Native one such as a form with file URIs. */
export type XMLHttpRequestBodyInit = Exclude<BodyInit, ReadableStream<Uint8Array>> | Exclude<RequestBody, null>

interface ProgressEventInit {
  lengthComputable: boolean
  loaded: number
  total: number
}

/** The event `progress`, `load`, `loadend` and the other request events are dispatched with. */
export interface ProgressEvent extends Event, ProgressEventInit {}

type ProgressEvents = {
  abort: ProgressEvent
  error: ProgressEvent
  load: ProgressEvent
  loadend: ProgressEvent
  loadstart: ProgressEvent
  progress: ProgressEvent
  timeout: ProgressEvent
}

type ProgressEventAttributes = {
  onabort: ProgressEvent
  onerror: ProgressEvent
  onload: ProgressEvent
  onloadend: ProgressEvent
  onloadstart: ProgressEvent
  onprogress: ProgressEvent
  ontimeout: ProgressEvent
}

type RequestEvents = ProgressEvents & { readystatechange: Event }
type RequestEventAttributes = ProgressEventAttributes & { onreadystatechange: Event }

const progressEventNames = ['abort', 'error', 'load', 'loadend', 'loadstart', 'progress', 'timeout'] as const

const UploadEventTarget = EventTarget<ProgressEvents, ProgressEventAttributes>(...progressEventNames)
const RequestEventTarget = EventTarget<RequestEvents, RequestEventAttributes>(...progressEventNames, 'readystatechange')

const UNSENT = 0
const OPENED = 1
const HEADERS_RECEIVED = 2
const LOADING = 3
const DONE = 4

// The interval the XMLHttpRequest standard gives for `progress` events while a body transfers.
const progressInterval = 50

const token = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/
const normalizedMethods = new Set(['DELETE', 'GET', 'HEAD', 'OPTIONS', 'POST', 'PUT'])
const forbiddenMethods = new Set(['CONNECT', 'TRACE', 'TRACK'])

function namedError(name: string, message: string): Error {
  const error = new Error(message)
  error.name = name
  return error
}

function invalidState(message: string): Error {
  return namedError('InvalidStateError', message)
}

function progress(type: keyof ProgressEvents, loaded: number, total: number): { type: keyof ProgressEvents } & ProgressEventInit {
  return { type: type, lengthComputable: total > 0, loaded: loaded, total: total }
}

/** Upload events. `XMLHttpRequest.upload` returns one. */
export class XMLHttpRequestUpload extends UploadEventTarget {
  /** @internal */
  constructor(key: typeof constructionKey) {
    super()
    if (key !== constructionKey) throw new TypeError('Illegal constructor')
  }
}

const constructionKey = Symbol('XMLHttpRequestUpload')

/** The request that `send()` started, so a later `open()` or `abort()` can end only its own. */
interface Transfer {
  readonly controller: AbortController
  readonly cancellation: FetchCancellationGroup
}

/**
 * XMLHttpRequest on native networking, for libraries such as Firebase's WebChannel and axios's default adapter.
 * Only asynchronous requests are supported. Like `fetch`, a request sends and stores cookies whatever `withCredentials` is,
 * since an app has no origin for requests to be cross-origin from. Upload events report the whole body once it is sent.
 */
export class XMLHttpRequest extends RequestEventTarget {
  static readonly UNSENT = UNSENT
  static readonly OPENED = OPENED
  static readonly HEADERS_RECEIVED = HEADERS_RECEIVED
  static readonly LOADING = LOADING
  static readonly DONE = DONE

  readonly UNSENT = UNSENT
  readonly OPENED = OPENED
  readonly HEADERS_RECEIVED = HEADERS_RECEIVED
  readonly LOADING = LOADING
  readonly DONE = DONE

  readonly #upload = new XMLHttpRequestUpload(constructionKey)
  #state = UNSENT
  #sending = false
  #method = 'GET'
  #url = ''
  #requestHeaders = new Map<string, string>()
  #timeout = 0
  #withCredentials = false
  #responseType: XMLHttpRequestResponseType = ''
  #overrideMimeType: string | undefined
  #transfer: Transfer | undefined
  #uploadComplete = true
  #sendStart = 0
  #timer: number | undefined

  #response: NativeResponse | undefined
  #responseHeaders: Headers | undefined
  #chunks: Uint8Array[] = []
  #received = 0
  #text = ''
  #decoder: TextDecoder | undefined
  #value: unknown = null
  #valueReady = false

  get upload(): XMLHttpRequestUpload { return this.#upload }
  get readyState(): number { return this.#state }

  get timeout(): number { return this.#timeout }
  set timeout(value: number) {
    this.#timeout = Math.max(0, Math.trunc(Number(value)) || 0)
    // The timeout counts from the start of `send()`, even when it changes later.
    if (this.#transfer !== undefined) this.#scheduleTimeout(this.#transfer)
  }

  get withCredentials(): boolean { return this.#withCredentials }
  set withCredentials(value: boolean) {
    if (this.#state !== UNSENT && this.#state !== OPENED) throw invalidState('withCredentials can only be set before send().')
    if (this.#sending) throw invalidState('withCredentials can only be set before send().')
    this.#withCredentials = Boolean(value)
  }

  get responseType(): XMLHttpRequestResponseType { return this.#responseType }
  set responseType(value: XMLHttpRequestResponseType) {
    // As in a worker, there is no DOM to parse a document into.
    if (value === 'document') return
    if (!['', 'arraybuffer', 'blob', 'json', 'text'].includes(value)) return
    if (this.#state === LOADING || this.#state === DONE) throw invalidState('responseType can only be set before the response loads.')
    this.#responseType = value
  }

  open(method: string, url: string | { readonly href: string }, async = true, username?: string | null, password?: string | null): void {
    const name = String(method)
    if (!token.test(name)) throw namedError('SyntaxError', `Invalid HTTP method: ${name}`)
    const upper = name.toUpperCase()
    if (forbiddenMethods.has(upper)) throw namedError('SecurityError', `Forbidden HTTP method: ${name}`)
    let parsed: { href: string, username: string, password: string }
    try {
      parsed = new URL(String(url))
    } catch {
      throw namedError('SyntaxError', `Invalid URL: ${String(url)}`)
    }
    if (!async) throw namedError('InvalidAccessError', 'Synchronous XMLHttpRequest is not supported.')
    if (username != null) parsed.username = username
    if (password != null) parsed.password = password

    this.#terminate()
    // The standard's open() unsets the upload listener flag, so the cancelled request fires no more upload events.
    this.#uploadComplete = true
    this.#method = normalizedMethods.has(upper) ? upper : name
    this.#url = parsed.href
    this.#sending = false
    this.#requestHeaders = new Map()
    this.#resetResponse()
    if (this.#state !== OPENED) {
      this.#state = OPENED
      this.dispatchEvent({ type: 'readystatechange' })
    }
  }

  setRequestHeader(name: string, value: string): void {
    if (this.#state !== OPENED || this.#sending) throw invalidState('setRequestHeader() can only be called between open() and send().')
    const field = String(name)
    if (!token.test(field)) throw namedError('SyntaxError', `Invalid HTTP header name: ${field}`)
    const normalized = String(value).replace(/^[\t\n\r ]+|[\t\n\r ]+$/g, '')
    if (/[\0\r\n]/.test(normalized)) throw namedError('SyntaxError', `Invalid HTTP header value for ${field}.`)
    const key = field.toLowerCase()
    const existing = this.#requestHeaders.get(key)
    this.#requestHeaders.set(key, existing === undefined ? normalized : `${existing}, ${normalized}`)
  }

  send(body?: XMLHttpRequestBodyInit | null): void {
    if (this.#state !== OPENED || this.#sending) throw invalidState('send() can only be called once after open().')
    const hasBody = body != null && this.#method !== 'GET' && this.#method !== 'HEAD'
    let requestBody: RequestBody | Promise<RequestBody> | null = null
    let total = 0
    if (hasBody) {
      const extracted = extractBody(body)
      const contentType = this.#requestHeaders.get('content-type')
      if (contentType === undefined) {
        if (extracted.contentType !== null) this.#requestHeaders.set('content-type', extracted.contentType)
      } else if (typeof body === 'string') {
        // A string is always sent as UTF-8, so a different charset in the author's Content-Type is corrected.
        this.#requestHeaders.set('content-type', contentType.replace(/;\s*charset\s*=\s*("[^"]*"|[^;]*)/gi, ';charset=UTF-8'))
      }
      requestBody = extracted.source.requestBody()
      total = byteLength(body)
    }

    const controller = new AbortController()
    const transfer: Transfer = { controller: controller, cancellation: fetchCancellation(controller.signal) }
    this.#transfer = transfer
    this.#sending = true
    this.#sendStart = Date.now()
    this.#uploadComplete = !hasBody
    this.#dispatchProgress(this, 'loadstart', 0, 0)
    // A listener can call open() or abort(), which ends this request before it starts, and then send() another one.
    if (this.#transfer !== transfer) return
    if (hasBody) this.#dispatchProgress(this.#upload, 'loadstart', 0, total)
    if (this.#transfer !== transfer) return
    this.#scheduleTimeout(transfer)
    void this.#run(transfer, requestBody, total)
  }

  abort(): void {
    this.#terminate()
    if ((this.#state === OPENED && this.#sending) || this.#state === HEADERS_RECEIVED || this.#state === LOADING) {
      this.#requestError('abort')
    }
    if (this.#state === DONE) {
      this.#state = UNSENT
      this.#resetResponse()
    }
  }

  get status(): number { return this.#responseHeaders === undefined ? 0 : this.#response?.status ?? 0 }
  get statusText(): string { return this.#responseHeaders === undefined ? '' : this.#response?.statusText ?? '' }
  get responseURL(): string { return this.#responseHeaders === undefined ? '' : this.#response?.url ?? '' }

  getResponseHeader(name: string): string | null {
    const headers = this.#responseHeaders
    if (headers === undefined) return null
    try {
      return headers.get(name)
    } catch {
      return null
    }
  }

  getAllResponseHeaders(): string {
    const headers = this.#responseHeaders
    if (headers === undefined) return ''
    let result = ''
    let previous: string | undefined
    for (const [name, value] of headers) {
      // Headers lists each Set-Cookie value on its own, and this method combines them like other fields.
      if (name === previous) result = `${result.slice(0, -2)}, ${value}\r\n`
      else result += `${name}: ${value}\r\n`
      previous = name
    }
    return result
  }

  overrideMimeType(mime: string): void {
    if (this.#state === LOADING || this.#state === DONE) throw invalidState('overrideMimeType() can only be called before the response loads.')
    this.#overrideMimeType = String(mime)
  }

  get responseText(): string {
    if (this.#responseType !== '' && this.#responseType !== 'text') throw invalidState(`responseText is not available for responseType '${this.#responseType}'.`)
    return this.#state === LOADING || this.#state === DONE ? this.#text : ''
  }

  get responseXML(): null {
    if (this.#responseType !== '' && this.#responseType !== 'document') throw invalidState(`responseXML is not available for responseType '${this.#responseType}'.`)
    return null
  }

  get response(): unknown {
    if (this.#responseType === '' || this.#responseType === 'text') return this.responseText
    if (this.#state !== DONE) return null
    if (!this.#valueReady) {
      this.#value = this.#bodyValue()
      this.#valueReady = true
    }
    return this.#value
  }

  get [Symbol.toStringTag](): string {
    return 'XMLHttpRequest'
  }

  async #run(transfer: Transfer, requestBody: RequestBody | Promise<RequestBody> | null, total: number): Promise<void> {
    const { cancellation } = transfer
    let response: NativeResponse
    try {
      const body = requestBody instanceof Promise ? await cancellation.observe(requestBody) : requestBody
      const headers = Object.fromEntries(this.#requestHeaders)
      response = await cancellation.observe(Networking.fetch(this.#url, {
        method: requestMethod(this.#method),
        headers: headers,
        body: body,
      }, cancellation.native))
    } catch {
      if (this.#transfer === transfer) this.#requestError('error')
      return
    }
    if (this.#transfer !== transfer) return

    this.#response = response
    this.#responseHeaders = Headers.fromResponse(response.headerEntries)
    if (!this.#uploadComplete) {
      // Native networking reports the response once the whole body has been sent. It reports no progress before that.
      this.#uploadComplete = true
      this.#dispatchProgress(this.#upload, 'progress', total, total)
      this.#dispatchProgress(this.#upload, 'load', total, total)
      this.#dispatchProgress(this.#upload, 'loadend', total, total)
      if (this.#transfer !== transfer) return
    }
    this.#state = HEADERS_RECEIVED
    this.dispatchEvent({ type: 'readystatechange' })
    if (this.#transfer !== transfer) return

    const length = Number(this.#responseHeaders.get('content-length'))
    const expected = Number.isSafeInteger(length) && length > 0 && this.#responseHeaders.get('content-encoding') === null ? length : 0
    const streamsText = this.#responseType === '' || this.#responseType === 'text'
    let lastProgress = Date.now()
    let pendingProgress: number | undefined
    const flushProgress = () => {
      if (pendingProgress !== undefined) clearTimeout(pendingProgress)
      pendingProgress = undefined
      lastProgress = Date.now()
      this.#dispatchProgress(this, 'progress', this.#received, expected)
    }
    let failed = false
    try {
      if (this.#method !== 'HEAD') {
        for (;;) {
          const chunk = await cancellation.observe(response.readBodyChunk())
          if (this.#transfer !== transfer) return
          if (chunk === undefined) break
          const bytes = new Uint8Array(chunk)
          this.#received += bytes.byteLength
          if (streamsText) {
            this.#decoder ??= new TextDecoder()
            this.#text += this.#decoder.decode(bytes, { stream: true })
          } else {
            this.#chunks.push(bytes)
          }
          // As in browsers, readystatechange reports every chunk, which streaming protocols read responseText from.
          this.#state = LOADING
          this.dispatchEvent({ type: 'readystatechange' })
          if (this.#transfer !== transfer) return
          if (Date.now() - lastProgress >= progressInterval) {
            flushProgress()
            if (this.#transfer !== transfer) return
          } else {
            // A progress event that is due fires after the interval even if no further chunk arrives.
            pendingProgress ??= setTimeout(() => {
              pendingProgress = undefined
              if (this.#transfer === transfer) flushProgress()
            }, progressInterval)
          }
        }
      }
    } catch {
      failed = true
    } finally {
      if (pendingProgress !== undefined) clearTimeout(pendingProgress)
    }
    if (this.#transfer !== transfer) return
    if (failed) {
      this.#requestError('error')
      return
    }
    if (streamsText && this.#decoder !== undefined) this.#text += this.#decoder.decode()

    this.#finishTransfer()
    this.#dispatchProgress(this, 'progress', this.#received, expected)
    this.#state = DONE
    this.#sending = false
    this.dispatchEvent({ type: 'readystatechange' })
    this.#dispatchProgress(this, 'load', this.#received, expected)
    this.#dispatchProgress(this, 'loadend', this.#received, expected)
  }

  /** The XMLHttpRequest standard's "request error steps", for a network error, an abort or a timeout. */
  #requestError(event: 'abort' | 'error' | 'timeout'): void {
    this.#finishTransfer()
    this.#state = DONE
    this.#sending = false
    this.#resetResponse()
    this.dispatchEvent({ type: 'readystatechange' })
    if (!this.#uploadComplete) {
      this.#uploadComplete = true
      this.#dispatchProgress(this.#upload, event, 0, 0)
      this.#dispatchProgress(this.#upload, 'loadend', 0, 0)
    }
    this.#dispatchProgress(this, event, 0, 0)
    this.#dispatchProgress(this, 'loadend', 0, 0)
  }

  #dispatchProgress(target: XMLHttpRequestUpload | XMLHttpRequest, type: keyof ProgressEvents, loaded: number, total: number): void {
    target.dispatchEvent(progress(type, loaded, total))
  }

  #scheduleTimeout(transfer: Transfer): void {
    if (this.#timer !== undefined) clearTimeout(this.#timer)
    this.#timer = undefined
    if (this.#timeout === 0) return
    const remaining = Math.max(0, this.#timeout - (Date.now() - this.#sendStart))
    this.#timer = setTimeout(() => {
      if (this.#transfer !== transfer) return
      this.#terminate()
      this.#requestError('timeout')
    }, remaining)
  }

  /** Stops the native request, if one is running, without firing events. */
  #terminate(): void {
    const transfer = this.#transfer
    this.#finishTransfer()
    transfer?.controller.abort()
  }

  #finishTransfer(): void {
    if (this.#timer !== undefined) clearTimeout(this.#timer)
    this.#timer = undefined
    this.#transfer = undefined
  }

  #resetResponse(): void {
    this.#response = undefined
    this.#responseHeaders = undefined
    this.#chunks = []
    this.#received = 0
    this.#text = ''
    this.#decoder = undefined
    this.#value = null
    this.#valueReady = false
  }

  #bodyValue(): unknown {
    const bytes = joinChunks(this.#chunks, this.#received)
    switch (this.#responseType) {
      case 'arraybuffer':
        return bytes.buffer
      case 'blob':
        return blobFromBytes(bytes, this.#mimeType())
      case 'json':
        try {
          return JSON.parse(new TextDecoder().decode(bytes))
        } catch {
          return null
        }
      default:
        return null
    }
  }

  #mimeType(): string {
    return this.#overrideMimeType ?? this.#responseHeaders?.get('content-type') ?? ''
  }
}

function requestMethod(method: string): RequestMethod {
  const value: unknown = Reflect.get(RequestMethod, method.toUpperCase())
  if (typeof value !== 'number') throw new TypeError(`Unsupported HTTP method: ${method}`)
  return value
}

/** The size of a body for upload progress, or 0 when it is not known before sending, as for a form. */
function byteLength(body: XMLHttpRequestBodyInit): number {
  if (typeof body === 'string') return utf8Length(body)
  if (body instanceof ArrayBuffer) return body.byteLength
  if (ArrayBuffer.isView(body)) return body.byteLength
  if ('sort' in body && 'append' in body) return utf8Length(body.toString())
  // A Blob from this runtime or from a library.
  const size: unknown = 'slice' in body ? Reflect.get(body, 'size') : undefined
  return typeof size === 'number' ? size : 0
}

function joinChunks(chunks: readonly Uint8Array[], length: number): Uint8Array<ArrayBuffer> {
  const [only] = chunks
  if (chunks.length === 1 && only !== undefined && only.byteOffset === 0 && only.buffer instanceof ArrayBuffer && only.byteLength === only.buffer.byteLength) {
    return new Uint8Array(only.buffer)
  }
  const bytes = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return bytes
}

function utf8Length(text: string): number {
  let length = text.length
  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index)
    if (code >= 0xd800 && code <= 0xdbff && index + 1 < text.length) {
      const next = text.charCodeAt(index + 1)
      if (next >= 0xdc00 && next <= 0xdfff) {
        // A surrogate pair is 4 bytes for 2 code units.
        length += 2
        index++
        continue
      }
    }
    if (code >= 0x800) length += 2
    else if (code >= 0x80) length += 1
  }
  return length
}
