import {Networking, RequestMethod, type RequestBody, type RequestOptions, type Response as NativeResponse} from 'react-nitro-networking'
import {fetchCancellation, type AbortSignal} from './AbortController'
import {Headers, type HeadersInit} from './Headers'

export interface FetchOptions {
  signal?: AbortSignal | null
  method?: string | RequestMethod
  headers?: HeadersInit
  body?: RequestBody
}

function requestMethod(value: string | RequestMethod): RequestMethod {
  if (typeof value === 'number') return value
  const name = value.toUpperCase()
  const method: unknown = Reflect.get(RequestMethod, name)
  if (typeof method === 'number') return method
  throw new TypeError(`Unsupported HTTP method: ${value}`)
}

function requestOptions(init: FetchOptions): RequestOptions {
  const options: RequestOptions = {}
  if (init.method !== undefined) options.method = requestMethod(init.method)
  if (init.headers !== undefined) {
    const headers = init.headers instanceof Headers ? init.headers : new Headers(init.headers)
    const fields = Object.fromEntries(headers)
    const cookies = headers.getSetCookie()
    if (cookies.length > 1) fields['set-cookie'] = cookies.join(', ')
    options.headers = fields
  }
  options.body = init.body
  return options
}

class FetchResponse {
  private responseHeaders?: Headers

  constructor(private readonly response: NativeResponse, private readonly signal?: AbortSignal | null) {}

  get headers(): Headers {
    if (!this.responseHeaders) this.responseHeaders = Headers.fromResponse(this.response.headers)
    return this.responseHeaders
  }
  get ok() { return this.response.ok }
  get status() { return this.response.status }
  get statusText() { return this.response.statusText }
  get url() { return this.response.url }
  get redirected() { return this.response.redirected }
  get type() { return this.response.type }
  get bodyUsed() { return this.response.bodyUsed }
  arrayBuffer(): Promise<ArrayBuffer> {
    if (this.signal?.aborted) return Promise.reject(this.signal.reason)
    const body = this.response.arrayBuffer()
    return withAbortReason(body, this.signal)
  }
  text(): Promise<string> {
    if (this.signal?.aborted) return Promise.reject(this.signal.reason)
    const body = this.response.text()
    return withAbortReason(body, this.signal)
  }
  json() {
    if (this.signal?.aborted) return Promise.reject(this.signal.reason)
    const body = this.response.json()
    return withAbortReason(body, this.signal)
  }
}

function withAbortReason<T>(operation: Promise<T>, signal?: AbortSignal | null): Promise<T> {
  if (signal == null) return operation
  return operation.catch(error => {
    signal.throwIfAborted()
    throw error
  })
}

export async function fetch(input: string | {readonly href: string}, init?: FetchOptions): Promise<FetchResponse> {
  const url = typeof input === 'string' ? input : input.href
  const options = init === undefined ? undefined : requestOptions(init)
  const signal = init?.signal
  const cancellation = signal == null ? undefined : fetchCancellation(signal)
  const operation = Networking.fetch(url, options, cancellation)
  const response = await withAbortReason(operation, signal)
  return new FetchResponse(response, signal)
}
