import { RequestMethod } from 'react-nitro-networking'
import type { FetchResponse, HeadersInit } from 'react-nitro-networking/installNetworkingGlobals'
import type { NetworkBody } from '../protocol'
import { send } from './transport'

type Fetch = typeof globalThis.fetch
type FetchInit = NonNullable<Parameters<Fetch>[1]>

const maxBody = 1024 * 1024
const textTypes = /json|text|xml|javascript|html|x-www-form-urlencoded|graphql|csv|yaml/i

let sequence = 0

function headerPairs(init: HeadersInit | undefined): [string, string][] {
  const pairs: [string, string][] = []
  if (init === undefined) return pairs
  try {
    new Headers(init).forEach((value, name) => pairs.push([name, value]))
  } catch {}
  return pairs
}

function methodName(method: FetchInit['method']): string {
  if (method === undefined) return 'GET'
  if (typeof method === 'number') return RequestMethod[method] ?? String(method)
  return method.toUpperCase()
}

function text(body: string, contentType?: string): NetworkBody {
  if (body.length > maxBody) return { kind: 'text', text: body.slice(0, maxBody), size: body.length, truncated: true, contentType: contentType }
  return { kind: 'text', text: body, size: body.length, contentType: contentType }
}

function describeBody(body: FetchInit['body']): NetworkBody {
  if (body === undefined || body === null) return { kind: 'none' }
  if (typeof body === 'string') return text(body)
  if (body instanceof URLSearchParams) return text(body.toString(), 'application/x-www-form-urlencoded')
  if (body instanceof ArrayBuffer || ArrayBuffer.isView(body)) return { kind: 'binary', size: body.byteLength }
  if ('forEach' in body) {
    const entries: [string, string][] = []
    body.forEach((value, name) => entries.push([name, typeof value === 'string' ? value : '[file]']))
    return { kind: 'form', entries: entries }
  }
  if ('getParts' in body) {
    const entries = body.getParts().map((part): [string, string] => [part.fieldName ?? '', 'string' in part ? part.string : '[file]'])
    return { kind: 'form', entries: entries }
  }
  if ('size' in body) return { kind: 'blob', size: body.size, contentType: body.type }
  return text(body.toString(), 'application/x-www-form-urlencoded')
}

async function readBody(response: FetchResponse, contentType: string): Promise<NetworkBody> {
  if (response.status === 204 || response.status === 304) return { kind: 'none' }
  // A clone reads the shared native body independently, so the caller can still read it.
  const copy = response.clone()
  if (contentType === '' || textTypes.test(contentType)) return text(await copy.text(), contentType)
  const buffer = await copy.arrayBuffer()
  return { kind: 'binary', size: buffer.byteLength, contentType: contentType }
}

/** Reports every `fetch` call, which also covers axios and other fetch-based clients. */
export function installNetwork() {
  const original = globalThis.fetch
  const instrumented: Fetch = async (input, init) => {
    sequence += 1
    const id = sequence
    const start = performance.now()
    send({
      type: 'network',
      data: {
        type: 'request',
        id: id,
        ts: Date.now(),
        method: methodName(init?.method),
        url: typeof input === 'string' ? input : input.href,
        headers: headerPairs(init?.headers),
        body: describeBody(init?.body),
      },
    })
    let response: FetchResponse
    try {
      response = await original(input, init)
    } catch (error) {
      send({
        type: 'network',
        data: {
          type: 'error',
          id: id,
          message: error instanceof Error ? error.message : String(error),
          aborted: error instanceof Error && error.name === 'AbortError',
          duration: performance.now() - start,
        },
      })
      throw error
    }
    const headers = headerPairs(response.headers)
    send({
      type: 'network',
      data: {
        type: 'response',
        id: id,
        status: response.status,
        statusText: response.statusText,
        url: response.url,
        redirected: response.redirected,
        headers: headers,
        ttfb: performance.now() - start,
      },
    })
    const contentType = headers.find(([name]) => name.toLowerCase() === 'content-type')?.[1] ?? ''
    readBody(response, contentType).then(
      (body) => send({ type: 'network', data: { type: 'body', id: id, body: body, duration: performance.now() - start } }),
      (error: unknown) => send({
        type: 'network',
        data: {
          type: 'body',
          id: id,
          body: { kind: 'unknown', text: `Could not read the body: ${error instanceof Error ? error.message : String(error)}` },
          duration: performance.now() - start,
        },
      }),
    )
    return response
  }
  globalThis.fetch = instrumented
}
