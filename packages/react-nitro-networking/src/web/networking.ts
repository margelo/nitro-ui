import type { AnyJSON } from 'nitro-core'
import { WebHybridObject } from 'react-nitro-core/web'
import type { ListenerSubscription } from '../ListenerSubscription'
import type { RequestBody } from '../RequestBody'
import { RequestMethod } from '../RequestMethod'
import type { ResponseType } from '../ResponseType'
import type { FetchCancellation as FetchCancellationSpec } from '../specs/FetchCancellation.nitro'
import type { Response as ResponseSpec, ResponseHeader } from '../specs/Response.nitro'
import type { WebSocket as WebSocketSpec } from '../specs/WebSocket.nitro'

export interface RequestOptions {
  method?: RequestMethod | keyof typeof RequestMethod
  body?: RequestBody
  headers?: Record<string, string>
}

export class FetchCancellation extends WebHybridObject implements FetchCancellationSpec {
  readonly controller = new AbortController()

  get cancelled(): boolean {
    return this.controller.signal.aborted
  }

  cancel(): void {
    this.controller.abort()
  }
}

function isJSON(value: unknown): value is AnyJSON {
  return value === null || ['string', 'number', 'boolean', 'object'].includes(typeof value)
}

/** Wraps a browser response in the native {@linkcode ResponseSpec} shape. */
export class Response extends WebHybridObject implements ResponseSpec {
  readonly #response: globalThis.Response
  #reader: ReadableStreamDefaultReader<Uint8Array> | undefined
  #cancelled = false

  constructor(response: globalThis.Response) {
    super()
    this.#response = response
  }

  get headers(): Record<string, string> {
    return Object.fromEntries(this.#response.headers.entries())
  }

  get headerEntries(): ResponseHeader[] {
    return [...this.#response.headers.entries()].map(([name, value]) => ({ name: name, value: value }))
  }

  get status(): number {
    return this.#response.status
  }

  get ok(): boolean {
    return this.#response.ok
  }

  get statusText(): string {
    return this.#response.statusText
  }

  get url(): string {
    return this.#response.url
  }

  get redirected(): boolean {
    return this.#response.redirected
  }

  get type(): ResponseType {
    return this.#response.type
  }

  get bodyUsed(): boolean {
    return this.#response.bodyUsed
  }

  arrayBuffer(): Promise<ArrayBuffer> {
    return this.#response.arrayBuffer()
  }

  async json(): Promise<AnyJSON> {
    const value: unknown = await this.#response.json()
    if (isJSON(value) === false) throw new TypeError('The response is not JSON.')
    return value
  }

  text(): Promise<string> {
    return this.#response.text()
  }

  async readBodyChunk(): Promise<ArrayBuffer | undefined> {
    if (this.#cancelled) throw new Error('The response body was cancelled.')
    const body = this.#response.body
    if (body === null) return undefined
    this.#reader ??= body.getReader()
    const { done, value } = await this.#reader.read()
    if (this.#cancelled) throw new Error('The response body was cancelled.')
    return done ? undefined : value.slice().buffer
  }

  cancelBody(): void {
    if (this.#cancelled) return
    this.#cancelled = true
    const cancelled = this.#reader === undefined ? this.#response.body?.cancel() : this.#reader.cancel()
    cancelled?.catch(() => {})
  }
}

function methodName(method: RequestMethod | keyof typeof RequestMethod | undefined): string {
  if (method === undefined) return 'GET'
  if (typeof method === 'string') {
    if (typeof RequestMethod[method] !== 'number') throw new TypeError(`Unsupported HTTP method: ${method}`)
    return method
  }
  const name = RequestMethod[method]
  if (name === undefined) throw new TypeError(`Unsupported HTTP method: ${method}`)
  return name
}

function body(value: RequestBody | undefined): BodyInit | undefined {
  if (value == null) return undefined
  if (typeof value === 'string' || value instanceof ArrayBuffer || value instanceof Blob ||
      value instanceof FormData || value instanceof URLSearchParams) return value
  if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength).slice()
  throw new TypeError('Unsupported fetch body type.')
}

export class Networking {
  private constructor() {
    throw new TypeError('Networking has no public constructor.')
  }

  static async fetch(url: string, options?: RequestOptions, cancellation?: FetchCancellationSpec): Promise<ResponseSpec> {
    const method = methodName(options?.method)
    if (options?.body != null && (method === 'GET' || method === 'HEAD')) {
      throw new TypeError('GET and HEAD requests cannot have a body.')
    }
    if (cancellation?.cancelled === true) throw new Error('The fetch was cancelled.')
    const signal = cancellation instanceof FetchCancellation ? cancellation.controller.signal : undefined
    try {
      const response = await fetch(url, { method: method, headers: options?.headers, body: body(options?.body), signal: signal })
      return new Response(response)
    } catch (error) {
      if (signal?.aborted === true) throw new Error('The fetch was cancelled.')
      throw error
    }
  }
}

function subscription<Listener>(listeners: Set<Listener>, listener: Listener): ListenerSubscription {
  listeners.add(listener)
  return { remove: () => { listeners.delete(listener) } }
}

const maximumBufferedMessages = 64
const maximumBufferedBytes = 1024 * 1024

function byteLength(data: string | ArrayBuffer): number {
  return typeof data === 'string' ? data.length * 2 : data.byteLength
}

type SocketState = 'connecting' | 'open' | 'closed'

/** Wraps a browser WebSocket in the native listener-based {@linkcode WebSocketSpec} API and its delivery rules. */
export class WebSocket extends WebHybridObject implements WebSocketSpec {
  readonly #socket: globalThis.WebSocket
  readonly #opened = new Set<() => void>()
  readonly #messages = new Set<(data: string | ArrayBuffer) => void>()
  readonly #closed = new Set<() => void>()
  readonly #errors = new Set<(error: Error) => void>()
  #state: SocketState = 'connecting'
  #error: Error | undefined
  #buffer: (string | ArrayBuffer)[] | undefined = []
  #bufferedBytes = 0

  constructor(url: string) {
    super()
    const socket = new globalThis.WebSocket(url)
    socket.binaryType = 'arraybuffer'
    socket.addEventListener('open', () => {
      if (this.#state !== 'connecting') return
      this.#state = 'open'
      for (const listener of [...this.#opened]) listener()
    })
    socket.addEventListener('message', (event) => {
      if (this.#state === 'closed') return
      const data: unknown = event.data
      const value = typeof data === 'string' || data instanceof ArrayBuffer ? data : String(data)
      const buffer = this.#buffer
      if (buffer === undefined) {
        for (const listener of [...this.#messages]) listener(value)
        return
      }
      buffer.push(value)
      this.#bufferedBytes += byteLength(value)
      if (buffer.length > maximumBufferedMessages || this.#bufferedBytes > maximumBufferedBytes) {
        this.#fail(new Error('The WebSocket received too many messages before a message listener was added.'))
      }
    })
    socket.addEventListener('close', () => this.#finish())
    socket.addEventListener('error', () => this.#fail(new Error(`WebSocket connection to ${url} failed.`)))
    this.#socket = socket
  }

  #fail(error: Error): void {
    if (this.#state === 'closed') return
    this.#error = error
    for (const listener of [...this.#errors]) listener(error)
    this.#socket.close()
    this.#finish()
  }

  #finish(): void {
    if (this.#state === 'closed') return
    this.#state = 'closed'
    this.#buffer = undefined
    for (const listener of [...this.#closed]) listener()
  }

  async send(data: string | ArrayBuffer): Promise<void> {
    const message = typeof data === 'string' ? data : data.slice(0)
    const socket = this.#socket
    if (this.#state === 'connecting') {
      await new Promise<void>((resolve, reject) => {
        const opened = this.addOnOpenedListener(() => {
          opened.remove()
          closed.remove()
          resolve()
        })
        const closed = this.addOnClosedListener(() => {
          opened.remove()
          closed.remove()
          reject(new Error('The WebSocket closed before it opened.'))
        })
      })
    }
    if (this.#state !== 'open' || socket.readyState !== globalThis.WebSocket.OPEN) throw new Error('The WebSocket is not open.')
    socket.send(message)
  }

  close(): void {
    if (this.#state === 'closed') return
    this.#socket.close()
    this.#finish()
    this.#opened.clear()
    this.#messages.clear()
    this.#closed.clear()
    this.#errors.clear()
  }

  addOnOpenedListener(listener: () => void): ListenerSubscription {
    const result = subscription(this.#opened, listener)
    if (this.#state === 'open') queueMicrotask(() => {
      if (this.#state === 'open' && this.#opened.has(listener)) listener()
    })
    return result
  }

  addOnMessageReceivedListener(listener: (data: string | ArrayBuffer) => void): ListenerSubscription {
    const result = subscription(this.#messages, listener)
    const buffered = this.#buffer
    if (buffered !== undefined) {
      this.#buffer = undefined
      this.#bufferedBytes = 0
      queueMicrotask(() => {
        for (const data of buffered) {
          if (this.#state === 'closed') return
          for (const current of [...this.#messages]) current(data)
        }
      })
    }
    return result
  }

  addOnClosedListener(listener: () => void): ListenerSubscription {
    const result = subscription(this.#closed, listener)
    if (this.#state === 'closed') queueMicrotask(() => {
      if (this.#closed.has(listener)) listener()
    })
    return result
  }

  addOnErrorListener(listener: (error: Error) => void): ListenerSubscription {
    const result = subscription(this.#errors, listener)
    const error = this.#error
    if (error !== undefined) queueMicrotask(() => {
      if (this.#errors.has(listener)) listener(error)
    })
    return result
  }
}
