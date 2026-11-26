import {Networking, RequestMethod, type RequestBody, type RequestOptions, type Response as NativeResponse} from 'react-nitro-networking'
import {abortReason, fetchCancellation, type FetchAbortSignal} from './AbortController'
import {Headers, requestHeaderFields, type HeadersInit} from './Headers'

type FetchMethod = NonNullable<RequestOptions['method']> | Lowercase<keyof typeof RequestMethod>

export interface FetchOptions {
  signal?: FetchAbortSignal | null
  method?: FetchMethod
  headers?: HeadersInit
  body?: RequestBody
}

function requestMethod(value: FetchMethod): RequestMethod {
  if (typeof value === 'number') return value
  const name = value.toUpperCase()
  const method: unknown = Reflect.get(RequestMethod, name)
  if (typeof method === 'number') return method
  throw new TypeError(`Unsupported HTTP method: ${value}`)
}

function requestOptions(init: FetchOptions): RequestOptions {
  const options: RequestOptions = {}
  if (init.method !== undefined) options.method = requestMethod(init.method)
  if (init.headers !== undefined) options.headers = requestHeaderFields(init.headers)
  options.body = init.body
  return options
}

export class FetchResponse {
  private responseHeaders?: Headers

  constructor(private readonly response: NativeResponse, private readonly signal?: FetchAbortSignal | null) {}

  get headers(): Headers {
    if (!this.responseHeaders) this.responseHeaders = Headers.fromResponse(this.response.headerEntries)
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
    if (this.signal?.aborted) return Promise.reject(abortReason(this.signal))
    const body = this.response.arrayBuffer()
    return withAbortReason(body, this.signal)
  }
  text(): Promise<string> {
    if (this.signal?.aborted) return Promise.reject(abortReason(this.signal))
    const body = this.response.text()
    return withAbortReason(body, this.signal)
  }
  json() {
    if (this.signal?.aborted) return Promise.reject(abortReason(this.signal))
    const body = this.response.json()
    return withAbortReason(body, this.signal)
  }
}

function withAbortReason<T>(operation: Promise<T>, signal?: FetchAbortSignal | null): Promise<T> {
  if (signal == null) return operation
  return new Promise<T>((resolve, reject) => {
    function onAbort() {
      if (signal?.aborted) {
        signal.removeEventListener('abort', onAbort)
        const reason = abortReason(signal)
        reject(reason)
      }
    }

    if (signal.aborted) onAbort()
    else signal.addEventListener('abort', onAbort)
    operation.then(value => {
      if (signal.aborted) onAbort()
      else {
        signal.removeEventListener('abort', onAbort)
        resolve(value)
      }
    }, error => {
      if (signal.aborted) onAbort()
      else {
        signal.removeEventListener('abort', onAbort)
        reject(error)
      }
    })
  })
}

export async function fetch(input: string | {readonly href: string}, init?: FetchOptions | null): Promise<FetchResponse> {
  const signal = init?.signal
  if (signal?.aborted) throw abortReason(signal)
  const url = typeof input === 'string' ? input : input.href
  const options = init != null ? requestOptions(init) : undefined
  const cancellation = signal == null ? undefined : fetchCancellation(signal)
  const operation = Networking.fetch(url, options, cancellation)
  const response = await withAbortReason(operation, signal)
  if (signal?.aborted) throw abortReason(signal)
  return new FetchResponse(response, signal)
}
