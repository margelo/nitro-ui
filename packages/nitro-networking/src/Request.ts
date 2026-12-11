import { AbortController, type FetchAbortSignal } from './AbortController'
import type { Blob } from './Blob'
import { Body, extractBody, type BodyInit, type BodySource } from './Body'
import type { RequestBody } from './RequestBody'
import type { FormData } from './FormData'
import { Headers, type HeadersInit } from './Headers'

declare const URL: new (input: string) => { readonly href: string }

export type RequestCredentials = 'omit' | 'same-origin' | 'include'
export type RequestRedirect = 'follow' | 'error' | 'manual'
export type RequestCache = 'default' | 'no-store' | 'reload' | 'no-cache' | 'force-cache' | 'only-if-cached'
export type RequestMode = 'navigate' | 'same-origin' | 'no-cors' | 'cors'
export type RequestInfo = string | { readonly href: string } | Request

/**
 * Options for a Request. Native networking acts on `method`, `headers`, `body`, `signal` and `credentials: 'omit'`.
 * The others are kept for libraries that read them back: redirects are always followed and there is no HTTP cache mode.
 */
export interface RequestInit {
  method?: string
  headers?: HeadersInit
  /** A Fetch body, or a React Native one such as a form with file URIs. */
  body?: BodyInit | RequestBody
  signal?: FetchAbortSignal | null
  credentials?: RequestCredentials
  redirect?: RequestRedirect
  cache?: RequestCache
  mode?: RequestMode
  referrer?: string
  referrerPolicy?: string
  integrity?: string
  keepalive?: boolean
}

const token = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/
const normalizedMethods = new Set(['DELETE', 'GET', 'HEAD', 'OPTIONS', 'POST', 'PUT'])
const forbiddenMethods = new Set(['CONNECT', 'TRACE', 'TRACK'])

function normalizeMethod(method: string): string {
  const value = String(method)
  if (!token.test(value)) throw new TypeError(`Invalid HTTP method: ${value}`)
  const upper = value.toUpperCase()
  if (forbiddenMethods.has(upper)) throw new TypeError(`Forbidden HTTP method: ${value}`)
  // The standard uppercases these six only, so `patch` stays as written.
  return normalizedMethods.has(upper) ? upper : value
}

function parseURL(input: string): string {
  try {
    return new URL(input).href
  } catch {
    throw new TypeError(`Invalid URL: ${input}`)
  }
}

/** What fetch sends for a request. Reading it marks the request's body as used. */
export interface OutgoingRequest {
  url: string
  method: string
  headers: Headers
  signal: FetchAbortSignal | undefined
  credentials: RequestCredentials
  source: BodySource | null
}

export const takeOutgoing = Symbol('takeOutgoing')

export class Request {
  readonly #url: string
  readonly #method: string
  readonly #headers: Headers
  #body: Body
  #signal: FetchAbortSignal | undefined
  readonly #credentials: RequestCredentials
  readonly #redirect: RequestRedirect
  readonly #cache: RequestCache
  readonly #mode: RequestMode
  readonly #referrer: string
  readonly #referrerPolicy: string
  readonly #integrity: string
  readonly #keepalive: boolean

  constructor(input: RequestInfo, init?: RequestInit) {
    if (arguments.length === 0) throw new TypeError('Request requires a URL.')
    const base = input instanceof Request ? input : undefined
    this.#url = base === undefined ? parseURL(String(input)) : base.url
    this.#method = init?.method === undefined ? base?.method ?? 'GET' : normalizeMethod(init.method)
    this.#headers = new Headers(init?.headers ?? base?.headers)
    // The raw signal, since the getter creates one that nothing passed in.
    const baseSignal = base === undefined ? undefined : base.#signal
    this.#signal = init?.signal === undefined ? baseSignal : init.signal ?? undefined
    this.#credentials = init?.credentials ?? base?.credentials ?? 'same-origin'
    this.#redirect = init?.redirect ?? base?.redirect ?? 'follow'
    this.#cache = init?.cache ?? base?.cache ?? 'default'
    this.#mode = init?.mode ?? base?.mode ?? 'cors'
    this.#referrer = init?.referrer ?? base?.referrer ?? 'about:client'
    this.#referrerPolicy = init?.referrerPolicy ?? base?.referrerPolicy ?? ''
    this.#integrity = init?.integrity ?? base?.integrity ?? ''
    this.#keepalive = init?.keepalive ?? base?.keepalive ?? false

    const hasBodyMethod = this.#method !== 'GET' && this.#method !== 'HEAD'
    const initBody = init?.body
    if (initBody != null) {
      if (!hasBodyMethod) throw new TypeError('GET and HEAD requests cannot have a body.')
      const extracted = extractBody(initBody)
      if (extracted.contentType !== null && !this.#headers.has('content-type')) {
        this.#headers.set('content-type', extracted.contentType)
      }
      this.#body = new Body(extracted.source)
    } else if (initBody === undefined && base !== undefined && !base.#body.isNull) {
      if (!hasBodyMethod) throw new TypeError('GET and HEAD requests cannot have a body.')
      // The new request takes over the body, so the original one can no longer be read or sent.
      this.#body = new Body(base.#body.take())
    } else {
      this.#body = new Body(null)
    }
  }

  get method(): string { return this.#method }
  get url(): string { return this.#url }
  get headers(): Headers { return this.#headers }
  get credentials(): RequestCredentials { return this.#credentials }
  get redirect(): RequestRedirect { return this.#redirect }
  get cache(): RequestCache { return this.#cache }
  get mode(): RequestMode { return this.#mode }
  get referrer(): string { return this.#referrer }
  get referrerPolicy(): string { return this.#referrerPolicy }
  get integrity(): string { return this.#integrity }
  get keepalive(): boolean { return this.#keepalive }
  get destination(): string { return '' }
  get body() { return this.#body.stream }
  get bodyUsed(): boolean { return this.#body.used }

  /** A request always has a signal. One that nothing passed in is created on first read and never aborts. */
  get signal(): FetchAbortSignal {
    this.#signal ??= new AbortController().signal
    return this.#signal
  }

  arrayBuffer(): Promise<ArrayBuffer> { return this.#body.arrayBuffer() }
  bytes(): Promise<Uint8Array> { return this.#body.bytes() }
  text(): Promise<string> { return this.#body.text() }
  json(): Promise<unknown> { return this.#body.json() }
  blob(): Promise<Blob> { return this.#body.blob(this.#headers.get('content-type')) }
  formData(): Promise<FormData> { return this.#body.formData(this.#headers.get('content-type')) }

  clone(): Request {
    const body = this.#body.clone()
    // Headers, signal and options are copied by the constructor. The body is attached after it, as one half of a tee.
    const copy = new Request(this, { body: null })
    copy.#body = body
    return copy
  }

  get [Symbol.toStringTag](): string {
    return 'Request'
  }

  /** @internal Used by fetch. Marks the body as used, as sending a request does. */
  [takeOutgoing](): OutgoingRequest {
    return {
      url: this.#url,
      method: this.#method,
      headers: this.#headers,
      signal: this.#signal,
      credentials: this.#credentials,
      source: this.#body.take(),
    }
  }
}
