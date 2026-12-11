import {Networking, RequestMethod, type RequestBody, type RequestOptions, type Response as NativeResponse} from './index'
import {abortReason, fetchCancellation, type FetchAbortSignal, type FetchCancellationGroup} from './AbortController'
import {Body, type BodySource, type StreamReads} from './Body'
import {Headers, requestHeaderFields} from './Headers'
import {Request, takeOutgoing, type RequestInfo, type RequestInit} from './Request'
import {Response, createResponse, isNullBodyStatus, type ResponseMeta} from './Response'
import type {ResponseType} from './ResponseType'
import {ReadableStream} from 'web-streams-polyfill'

type FetchMethod = NonNullable<RequestOptions['method']> | keyof typeof RequestMethod | Lowercase<keyof typeof RequestMethod>

/** Request options. `method` also takes a native `RequestMethod`. */
export interface FetchOptions extends Omit<RequestInit, 'method'> {
  method?: FetchMethod
}

/** @deprecated Use `Response`, which fetch resolves with. */
export type FetchResponse = Response

function requestMethod(value: FetchMethod | string): RequestMethod {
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
  if (init.credentials === 'omit') options.handleCookies = false
  return options
}

interface SharedBody {
  /** Clones share one native body, so they read it whole instead of streaming it. */
  cloned: boolean
}

/** Status, headers and URL of a native response, read from it when first asked for. */
class NativeMeta implements ResponseMeta {
  #headers?: Headers

  constructor(private readonly response: NativeResponse) {}

  get status(): number { return this.response.status }
  get statusText(): string { return this.response.statusText }
  get url(): string { return this.response.url }
  get redirected(): boolean { return this.response.redirected }
  get type(): ResponseType { return this.response.type }

  get headers(): Headers {
    this.#headers ??= Headers.fromResponse(this.response.headerEntries)
    return this.#headers
  }

  clone(): ResponseMeta {
    // The headers are immutable, so a clone can share them.
    return this
  }
}

/** A body that native networking is still receiving. */
class NativeBody implements BodySource {
  constructor(
    private readonly response: NativeResponse,
    private readonly cancellation?: FetchCancellationGroup,
    private readonly shared: SharedBody = {cloned: false},
  ) {}

  private observe<T>(operation: Promise<T>): Promise<T> {
    return this.cancellation ? this.cancellation.observe(operation) : operation
  }

  private bulk<T>(read: () => Promise<T>): Promise<T> {
    try {
      this.cancellation?.throwIfAborted()
      return this.observe(read())
    } catch (error) {
      return Promise.reject(error)
    }
  }

  bytes(): Promise<Uint8Array> {
    return this.bulk(() => this.response.arrayBuffer()).then(buffer => new Uint8Array(buffer))
  }

  text(): Promise<string> {
    return this.bulk(() => this.response.text())
  }

  /** Parsed natively, without a JavaScript string of the whole body. */
  json(): Promise<unknown> {
    return this.bulk(() => this.response.json())
  }

  tee(): [BodySource, BodySource] {
    this.shared.cloned = true
    return [this, new NativeBody(this.response, this.cancellation, this.shared)]
  }

  requestBody(): Promise<RequestBody> {
    return this.bulk(() => this.response.arrayBuffer())
  }

  /** Streams the body in the chunks it arrives in. */
  stream(reads: StreamReads): ReadableStream<Uint8Array> {
    let removeAbortListener: (() => void) | undefined
    let finished = false
    return new ReadableStream<Uint8Array>({
      start: (controller) => {
        removeAbortListener = this.cancellation?.onAbort((reason) => controller.error(reason))
      },
      pull: async (controller) => {
        reads.read()
        this.cancellation?.throwIfAborted()
        if (this.shared.cloned) {
          // A clone can't take chunks the other clone also needs, so it reads the whole body once.
          const whole = finished ? new ArrayBuffer(0) : await this.observe(this.response.arrayBuffer())
          finished = true
          removeAbortListener?.()
          if (whole.byteLength > 0) controller.enqueue(new Uint8Array(whole))
          controller.close()
          return
        }
        const chunk = await this.observe(this.response.readBodyChunk())
        if (chunk === undefined) {
          removeAbortListener?.()
          controller.close()
        } else {
          controller.enqueue(new Uint8Array(chunk))
        }
      },
      cancel: () => {
        removeAbortListener?.()
        // Cancelling after text() or another bulk read leaves that read running.
        if (reads.cancel() && !this.shared.cloned) this.response.cancelBody()
      },
    }, {highWaterMark: 0})
  }
}

async function send(url: string, options: RequestOptions | undefined, signal: FetchAbortSignal | null | undefined): Promise<Response> {
  const cancellation = signal == null ? undefined : fetchCancellation(signal)
  const operation = Networking.fetch(url, options, cancellation?.native)
  const native = cancellation ? await cancellation.observe(operation) : await operation
  cancellation?.throwIfAborted()
  const hasBody = options?.method !== RequestMethod.HEAD && !isNullBodyStatus(native.status)
  const body = new Body(hasBody ? new NativeBody(native, cancellation) : null)
  return Response[createResponse](new NativeMeta(native), body)
}

async function sendRequest(request: Request): Promise<Response> {
  const outgoing = request[takeOutgoing]()
  if (outgoing.signal?.aborted) throw abortReason(outgoing.signal)
  const options: RequestOptions = {
    method: requestMethod(outgoing.method),
    headers: requestHeaderFields(outgoing.headers),
  }
  if (outgoing.credentials === 'omit') options.handleCookies = false
  if (outgoing.source !== null) {
    const body = outgoing.source.requestBody()
    options.body = body instanceof Promise ? await body : body
    if (outgoing.signal?.aborted) throw abortReason(outgoing.signal)
  }
  return send(outgoing.url, options, outgoing.signal)
}

function requestInit(init: FetchOptions): RequestInit {
  const {method, ...rest} = init
  const result: RequestInit = rest
  if (method !== undefined) result.method = typeof method === 'number' ? RequestMethod[method] : method
  return result
}

/**
 * Fetches a URL or Request with native networking. The response body is read lazily.
 * Native networking follows redirects itself, so `redirect` has no effect.
 */
export async function fetch(input: RequestInfo, init?: FetchOptions | null): Promise<Response> {
  // A URL with plain options skips building a Request.
  if (input instanceof Request) return sendRequest(init == null ? input : new Request(input, requestInit(init)))
  const signal = init?.signal
  if (signal?.aborted) throw abortReason(signal)
  const url = typeof input === 'string' ? input : input.href
  const options = init != null ? requestOptions(init) : undefined
  return send(url, options, signal)
}

