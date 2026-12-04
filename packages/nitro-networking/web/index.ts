import type { AnyJSON } from 'nitro-core'
import { browser, HybridObject, Listeners, registerHybridClass, reportUIError, type StaticMembers } from 'nitro-ui-web'
import type { ResponseType } from '../src/ResponseType'
import type { FetchCancellation } from '../src/specs/FetchCancellation.nitro'
import { RequestMethod, type FormDataPart, type Networking, type RequestOptions } from '../src/specs/Networking.nitro'
import type { Response, ResponseHeader } from '../src/specs/Response.nitro'
import type { WebSocket } from '../src/specs/WebSocket.nitro'

class WebFetchCancellation extends HybridObject implements FetchCancellation {
  readonly controller = new browser.AbortController()

  get cancelled() {
    return this.controller.signal.aborted
  }

  cancel() {
    this.controller.abort()
  }
}

const methods = {
  [RequestMethod.GET]: 'GET',
  [RequestMethod.HEAD]: 'HEAD',
  [RequestMethod.POST]: 'POST',
  [RequestMethod.PUT]: 'PUT',
  [RequestMethod.PATCH]: 'PATCH',
  [RequestMethod.DELETE]: 'DELETE',
  [RequestMethod.OPTIONS]: 'OPTIONS',
} as const

function formData(parts: readonly FormDataPart[]): FormData {
  const data = new FormData()
  for (const part of parts) {
    if (part.fileUri !== undefined) throw new Error(`Form field ${part.name} uses a file URI, which browsers cannot read. Send its bytes instead.`)
    if (part.bytes !== undefined) {
      const options = part.mimeType === undefined ? undefined : { type: part.mimeType }
      data.append(part.name, new Blob([part.bytes], options), part.fileName ?? 'blob')
    } else {
      data.append(part.name, part.value ?? '')
    }
  }
  return data
}

function isAnyJSON(value: unknown): value is AnyJSON {
  if (value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return true
  if (Array.isArray(value)) return value.every(isAnyJSON)
  if (typeof value === 'object') return Object.values(value).every(isAnyJSON)
  return false
}

const responseTypes: readonly ResponseType[] = ['basic', 'cors', 'default', 'error', 'opaque', 'opaqueredirect']

class WebResponse extends HybridObject implements Response {
  readonly #response: globalThis.Response
  #reader: ReadableStreamDefaultReader<Uint8Array> | undefined
  #used = false

  constructor(response: globalThis.Response) {
    super()
    this.#response = response
  }

  get headers() {
    const headers: Record<string, string> = {}
    for (const [name, value] of this.#response.headers) headers[name] = value
    return headers
  }

  /** Browsers hide `Set-Cookie`, so its values never appear here. */
  get headerEntries(): ResponseHeader[] {
    return Array.from(this.#response.headers, ([name, value]) => ({ name: name, value: value }))
  }

  get status() {
    return this.#response.status
  }

  get ok() {
    return this.#response.ok
  }

  get statusText() {
    return this.#response.statusText
  }

  get url() {
    return this.#response.url
  }

  get redirected() {
    return this.#response.redirected
  }

  get type(): ResponseType {
    return responseTypes.find((type) => type === this.#response.type) ?? 'default'
  }

  get bodyUsed() {
    return this.#used
  }

  #consume() {
    if (this.#used) throw new TypeError('The response body has already been read.')
    this.#used = true
    return this.#response
  }

  async arrayBuffer() {
    return this.#consume().arrayBuffer()
  }

  async text() {
    return this.#consume().text()
  }

  async json(): Promise<AnyJSON> {
    const text = await this.text()
    const value: unknown = JSON.parse(text.startsWith('\uFEFF') ? text.slice(1) : text)
    if (isAnyJSON(value) === false) throw new TypeError('The response body is not JSON.')
    return value
  }

  async readBodyChunk(): Promise<ArrayBuffer | undefined> {
    let reader = this.#reader
    if (reader === undefined) {
      const body = this.#consume().body
      if (body === null) return undefined
      reader = body.getReader()
      this.#reader = reader
    }
    const chunk = await reader.read()
    if (chunk.done) return undefined
    return chunk.value.slice().buffer
  }

  cancelBody() {
    this.#used = true
    const reader = this.#reader
    if (reader !== undefined) {
      reader.cancel().catch(() => {})
    } else {
      this.#response.body?.cancel().catch(() => {})
    }
  }
}

class WebNetworking extends HybridObject implements Networking {
  static async fetch(url: string, options?: RequestOptions, cancellation?: FetchCancellation): Promise<Response> {
    const method = methods[options?.method ?? RequestMethod.GET]
    let body: BodyInit | undefined
    if (options?.bodyFormData !== undefined) {
      body = formData(options.bodyFormData)
    } else {
      body = options?.body
    }
    if (body !== undefined && (method === 'GET' || method === 'HEAD')) throw new TypeError(`${method} requests cannot have a body.`)
    let signal: AbortSignal | undefined
    if (cancellation instanceof WebFetchCancellation) signal = cancellation.controller.signal
    const response = await browser.fetch(url, { method: method, headers: options?.headers, body: body, signal: signal })
    return new WebResponse(response)
  }
}

const bufferedMessageLimit = 64
const bufferedByteLimit = 1024 * 1024

class WebWebSocket extends HybridObject implements WebSocket {
  readonly #socket: globalThis.WebSocket
  readonly #opened = new Listeners<[]>()
  readonly #messages = new Listeners<[string | ArrayBuffer]>()
  readonly #closed = new Listeners<[]>()
  readonly #errors = new Listeners<[Error]>()
  #buffer: (string | ArrayBuffer)[] = []
  #bufferedBytes = 0
  #isOpen = false
  #isClosed = false
  #error: Error | undefined

  constructor(url: string) {
    super()
    const parsed = browser.URL.parse(url)
    if (parsed === null || (parsed.protocol !== 'ws:' && parsed.protocol !== 'wss:')) {
      throw new TypeError(`Invalid WebSocket URL ${url}: expected an absolute ws:// or wss:// URL.`)
    }
    const socket = new browser.WebSocket(url)
    socket.binaryType = 'arraybuffer'
    socket.addEventListener('open', () => {
      this.#isOpen = true
      this.#opened.emit()
    })
    socket.addEventListener('message', (event) => this.#receive(event.data))
    socket.addEventListener('error', () => this.#fail(new Error(`The WebSocket connection to ${url} failed.`)))
    socket.addEventListener('close', () => this.#finish())
    this.#socket = socket
  }

  #receive(data: unknown) {
    let message: string | ArrayBuffer
    if (typeof data === 'string' || data instanceof ArrayBuffer) {
      message = data
    } else {
      return
    }
    if (this.#messages.size > 0) {
      this.#messages.emit(message)
      return
    }
    this.#buffer.push(message)
    this.#bufferedBytes += typeof message === 'string' ? message.length * 2 : message.byteLength
    if (this.#buffer.length > bufferedMessageLimit || this.#bufferedBytes > bufferedByteLimit) {
      this.#fail(new Error('The WebSocket received too many messages before a message listener was added.'))
      this.#socket.close()
    }
  }

  #fail(error: Error) {
    if (this.#isClosed || this.#error !== undefined) return
    this.#error = error
    this.#errors.emit(error)
  }

  #finish() {
    if (this.#isClosed) return
    this.#isClosed = true
    this.#buffer = []
    this.#closed.emit()
    this.#opened.clear()
    this.#messages.clear()
    this.#closed.clear()
    this.#errors.clear()
  }

  send(data: string | ArrayBuffer): Promise<void> {
    if (this.#isClosed) return Promise.reject(new Error('The WebSocket is closed.'))
    const message = typeof data === 'string' ? data : data.slice(0)
    if (this.#socket.readyState === browser.WebSocket.OPEN) {
      this.#socket.send(message)
      return Promise.resolve()
    }
    return new Promise((resolve, reject) => {
      const opened = this.#opened.add(() => {
        closed.remove()
        try {
          this.#socket.send(message)
          resolve()
        } catch (error) {
          reject(error)
        }
      })
      const closed = this.#closed.add(() => {
        opened.remove()
        reject(new Error('The WebSocket closed before the message was sent.'))
      })
    })
  }

  close() {
    if (this.#isClosed) return
    this.#socket.close()
    this.#finish()
  }

  addOnOpenedListener(listener: () => void) {
    const subscription = this.#opened.add(listener)
    if (this.#isOpen && this.#isClosed === false) notify(listener)
    return subscription
  }

  addOnMessageReceivedListener(listener: (data: string | ArrayBuffer) => void) {
    const subscription = this.#messages.add(listener)
    const buffered = this.#buffer
    this.#buffer = []
    this.#bufferedBytes = 0
    for (const message of buffered) notify(() => listener(message))
    return subscription
  }

  addOnClosedListener(listener: () => void) {
    if (this.#isClosed) {
      notify(listener)
      return { remove: () => {} }
    }
    return this.#closed.add(listener)
  }

  addOnErrorListener(listener: (error: Error) => void) {
    const error = this.#error
    if (error !== undefined) notify(() => listener(error))
    if (this.#isClosed) return { remove: () => {} }
    return this.#errors.add(listener)
  }

  override dispose() {
    this.close()
  }
}

function notify(listener: () => void) {
  try {
    listener()
  } catch (error) {
    reportUIError(error)
  }
}

registerHybridClass('networking.FetchCancellation', WebFetchCancellation)
registerHybridClass('networking.Networking', WebNetworking satisfies StaticMembers<typeof Networking>)
registerHybridClass('networking.Response', WebResponse)
registerHybridClass('networking.WebSocket', WebWebSocket)
