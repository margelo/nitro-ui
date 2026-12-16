import type { Blob } from './Blob'
import { Body, extractBody, type BodyInit, type BodySource } from './Body'
import type { FormData } from './FormData'
import { Headers, type HeadersInit } from './Headers'
import type { ResponseType } from './ResponseType'

declare const URL: new (input: string) => { readonly href: string }

export interface ResponseInit {
  status?: number
  statusText?: string
  headers?: HeadersInit
}

/** The parts of a response other than its body. A native response reads them on demand. */
export interface ResponseMeta {
  readonly status: number
  readonly statusText: string
  readonly url: string
  readonly redirected: boolean
  readonly type: ResponseType
  readonly headers: Headers
  /** The parts of a clone. Mutable headers are copied, immutable ones can be shared. */
  clone(): ResponseMeta
}

class StaticMeta implements ResponseMeta {
  constructor(
    readonly status: number,
    readonly statusText: string,
    readonly type: ResponseType,
    readonly headers: Headers,
  ) {}

  get url(): string { return '' }
  get redirected(): boolean { return false }

  clone(): ResponseMeta {
    return new StaticMeta(this.status, this.statusText, this.type, new Headers(this.headers))
  }
}

interface Adopted {
  meta: ResponseMeta
  body: Body
}

// Set right before an internal `new Response()`, so creating a fetched response allocates nothing it discards.
let adopted: Adopted | undefined

const nullBodyStatuses = new Set([101, 103, 204, 205, 304])
const redirectStatuses = new Set([301, 302, 303, 307, 308])

export function isNullBodyStatus(status: number): boolean {
  return nullBodyStatuses.has(status)
}

export const createResponse = Symbol('createResponse')

export class Response {
  readonly #meta: ResponseMeta
  readonly #body: Body

  constructor(body?: BodyInit | null, init?: ResponseInit) {
    if (adopted !== undefined) {
      this.#meta = adopted.meta
      this.#body = adopted.body
      adopted = undefined
      return
    }
    const status = init?.status ?? 200
    if (!Number.isInteger(status) || status < 200 || status > 599) throw new RangeError(`Invalid response status: ${status}`)
    const statusText = init?.statusText === undefined ? '' : String(init.statusText)
    if (/[^\t\x20-\x7e\x80-\xff]/.test(statusText)) throw new TypeError('Invalid response status text.')
    const headers = new Headers(init?.headers)
    let source: BodySource | null = null
    if (body != null) {
      if (isNullBodyStatus(status)) throw new TypeError(`A response with status ${status} cannot have a body.`)
      const extracted = extractBody(body)
      if (extracted.contentType !== null && !headers.has('content-type')) headers.set('content-type', extracted.contentType)
      source = extracted.source
    }
    this.#meta = new StaticMeta(status, statusText, 'default', headers)
    this.#body = new Body(source)
  }

  static error(): Response {
    return Response[createResponse](new StaticMeta(0, '', 'error', new Headers()), new Body(null))
  }

  static json(data: unknown, init?: ResponseInit): Response {
    const text = JSON.stringify(data)
    if (text === undefined) throw new TypeError('The value cannot be converted to JSON.')
    const headers = new Headers(init?.headers)
    if (!headers.has('content-type')) headers.set('content-type', 'application/json')
    return new Response(text, { status: init?.status, statusText: init?.statusText, headers: headers })
  }

  static redirect(url: string | { readonly href: string }, status = 302): Response {
    if (!redirectStatuses.has(status)) throw new RangeError(`Invalid redirect status: ${status}`)
    const location = new URL(String(url)).href
    const headers = new Headers({ location: location })
    return Response[createResponse](new StaticMeta(status, '', 'default', headers), new Body(null))
  }

  /** @internal Creates a response from parts that the constructor does not accept, such as a native response. */
  static [createResponse](meta: ResponseMeta, body: Body): Response {
    adopted = { meta: meta, body: body }
    return new Response()
  }

  get headers(): Headers { return this.#meta.headers }
  get ok(): boolean { return this.#meta.status >= 200 && this.#meta.status <= 299 }
  get status(): number { return this.#meta.status }
  get statusText(): string { return this.#meta.statusText }
  get url(): string { return this.#meta.url }
  get redirected(): boolean { return this.#meta.redirected }
  get type(): ResponseType { return this.#meta.type }
  get body() { return this.#body.stream }
  get bodyUsed(): boolean { return this.#body.used }

  arrayBuffer(): Promise<ArrayBuffer> { return this.#body.arrayBuffer() }
  bytes(): Promise<Uint8Array> { return this.#body.bytes() }
  text(): Promise<string> { return this.#body.text() }
  json(): Promise<unknown> { return this.#body.json() }
  blob(): Promise<Blob> { return this.#body.blob(this.#meta.headers.get('content-type')) }
  formData(): Promise<FormData> { return this.#body.formData(this.#meta.headers.get('content-type')) }

  clone(): Response {
    const body = this.#body.clone()
    return Response[createResponse](this.#meta.clone(), body)
  }

  get [Symbol.toStringTag](): string {
    return 'Response'
  }
}
