import {Networking, RequestMethod, type RequestBody, type RequestOptions, type Response as NativeResponse} from 'react-nitro-networking'
import {Headers, type HeadersInit} from './Headers'

export interface FetchOptions {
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
  private used = false

  constructor(private readonly response: NativeResponse, private readonly hasBody: boolean) {}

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
  get bodyUsed() { return this.used }

  clone(): FetchResponse {
    if (this.used) throw new TypeError('Response body has already been consumed.')
    return new FetchResponse(this.response, this.hasBody)
  }

  async arrayBuffer() {
    this.consume()
    return this.response.arrayBuffer()
  }

  async text() {
    this.consume()
    return this.response.text()
  }

  async json() {
    this.consume()
    return this.response.json()
  }

  private consume(): void {
    if (this.used) throw new TypeError('Response body has already been consumed.')
    this.used = this.hasBody
  }
}

export async function fetch(input: string | {readonly href: string}, init?: FetchOptions): Promise<FetchResponse> {
  const url = typeof input === 'string' ? input : input.href
  const options = init === undefined ? undefined : requestOptions(init)
  const response = await Networking.fetch(url, options)
  const status = response.status
  const hasBody = options?.method !== RequestMethod.HEAD && status !== 101 && status !== 103 &&
    status !== 204 && status !== 205 && status !== 304
  return new FetchResponse(response, hasBody)
}
