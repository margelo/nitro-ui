import {Networking, RequestMethod, type RequestBody, type RequestOptions, type Response as NativeResponse} from 'react-nitro-networking'
import {Headers, requestHeaderFields, type HeadersInit} from './Headers'

type FetchMethod = NonNullable<RequestOptions['method']> | Lowercase<keyof typeof RequestMethod>

export interface FetchOptions {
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

  constructor(private readonly response: NativeResponse) {}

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
  arrayBuffer() { return this.response.arrayBuffer() }
  text() { return this.response.text() }
  json() { return this.response.json() }
}

export async function fetch(input: string | {readonly href: string}, init?: FetchOptions | null): Promise<FetchResponse> {
  const url = typeof input === 'string' ? input : input.href
  const options = init != null ? requestOptions(init) : undefined
  const response = await Networking.fetch(url, options)
  return new FetchResponse(response)
}
