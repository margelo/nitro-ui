import { Networking as NativeNetworking, RequestMethod } from './specs/Networking.nitro'
import type { Response } from './specs/Response.nitro'
import { normalizeRequestBody, type RequestBody } from './RequestBody'

export interface RequestOptions {
  /** An HTTP method enum member or its uppercase name. Defaults to GET. */
  method?: RequestMethod | keyof typeof RequestMethod
  body?: RequestBody
  headers?: Record<string, string>
}

async function readFormDataFile(uri: string): Promise<ArrayBuffer> {
  if (/^https?:\/\//i.test(uri)) {
    const response = await NativeNetworking.fetch(uri)
    if (!response.ok) throw new Error(`Could not read FormData file (HTTP ${response.status}): ${uri}`)
    return response.arrayBuffer()
  }
  return NativeNetworking.readFormDataFile(uri)
}

export class Networking {
  private constructor() {
    throw new TypeError('Networking has no public constructor.')
  }

  static async fetch(url: string, options?: RequestOptions): Promise<Response> {
    if (options == null) return NativeNetworking.fetch(url)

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
      return NativeNetworking.fetch(url, { method: method, headers: options.headers })
    }
    if (method === RequestMethod.GET || method === RequestMethod.HEAD) {
      throw new TypeError('GET and HEAD requests cannot have a body.')
    }

    const headers = { ...options.headers }
    const result = normalizeRequestBody(body, readFormDataFile)
    const normalized = result instanceof Promise ? await result : result
    if (normalized.contentType !== undefined) {
      const names = Object.keys(headers)
      const contentTypes = names.filter(name => name.toLowerCase() === 'content-type')
      if (normalized.multipart || contentTypes.length === 0) {
        for (const name of contentTypes) delete headers[name]
        headers['Content-Type'] = normalized.contentType
      }
    }
    return NativeNetworking.fetch(url, { method: method, body: normalized.body, headers: headers })
  }
}
