import { Networking as NativeNetworking, type RequestMethod } from './specs/Networking.nitro'
import type { Response } from './specs/Response.nitro'
import { normalizeRequestBody, type RequestBody } from './RequestBody'

export interface RequestOptions {
  /** One of the seven supported RequestMethod values, in any casing. Defaults to GET. */
  method?: string
  body?: RequestBody
  headers?: Record<string, string>
}

function normalizeMethod(method: string): RequestMethod {
  const name = method.toUpperCase()
  switch (name) {
    case 'GET':
    case 'HEAD':
    case 'POST':
    case 'PUT':
    case 'PATCH':
    case 'DELETE':
    case 'OPTIONS':
      return name
    default:
      throw new TypeError(`Unsupported HTTP method: ${method}`)
  }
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

    const method = normalizeMethod(options.method ?? 'GET')
    const body = options.body
    if (body == null) {
      return NativeNetworking.fetch(url, { method: method, headers: options.headers })
    }
    if (method === 'GET' || method === 'HEAD') {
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
