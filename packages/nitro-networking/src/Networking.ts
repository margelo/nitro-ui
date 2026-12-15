import type { FetchCancellation } from './specs/FetchCancellation.nitro'
import { Networking as NativeNetworking, RequestMethod } from './specs/Networking.nitro'
import type { Response } from './specs/Response.nitro'
import { normalizeRequestBody, type NormalizedRequestBody, type RequestBody } from './RequestBody'

export interface RequestOptions {
  /** An HTTP method enum member or its uppercase name. Defaults to GET. */
  method?: RequestMethod | keyof typeof RequestMethod
  body?: RequestBody
  headers?: Record<string, string>
  /** Set to false to neither send stored cookies nor store cookies from the response. Defaults to true. Android keeps no cookies. */
  handleCookies?: boolean
}

export class Networking {
  private constructor() {
    throw new TypeError('Networking has no public constructor.')
  }

  static async fetch(url: string, options?: RequestOptions, cancellation?: FetchCancellation): Promise<Response> {
    if (options == null) return NativeNetworking.fetch(url, undefined, cancellation)

    const input = options.method ?? RequestMethod.GET
    let method: RequestMethod
    if (typeof input === 'string') {
      method = RequestMethod[input]
      if (typeof method !== 'number') throw new TypeError(`Unsupported HTTP method: ${input}`)
    } else {
      method = input
    }
    const body = options.body
    if (body == null) {
      return NativeNetworking.fetch(url, {
        method: method,
        headers: options.headers,
        handleCookies: options.handleCookies,
      }, cancellation)
    }
    if (method === RequestMethod.GET || method === RequestMethod.HEAD) {
      throw new TypeError('GET and HEAD requests cannot have a body.')
    }

    const headers = { ...options.headers }
    const result = normalizeRequestBody(body)
    let normalized: NormalizedRequestBody
    if (result instanceof Promise) {
      normalized = await result
      if (cancellation?.cancelled) throw new Error('The fetch was cancelled.')
    } else {
      normalized = result
    }
    if (normalized.contentType !== undefined) {
      const names = Object.keys(headers)
      const hasContentType = names.some(name => name.toLowerCase() === 'content-type')
      if (!hasContentType) headers['Content-Type'] = normalized.contentType
    }
    return NativeNetworking.fetch(url, {
      method: method,
      body: normalized.body,
      bodyFormData: normalized.bodyFormData,
      headers: headers,
      handleCookies: options.handleCookies,
    }, cancellation)
  }
}
