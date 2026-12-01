const charsetPattern = /;\s*charset\s*=\s*"?([^";\s]+)"?/i
const installed = Symbol.for('react-nitro.fetch')

function charsetOf(response: Response): string | undefined {
  const type = response.headers.get('content-type')
  if (type === null) return undefined
  const match = charsetPattern.exec(type)
  const charset = match?.[1]?.toLowerCase()
  return charset === undefined || charset === 'utf-8' || charset === 'utf8' ? undefined : charset
}

/** Decodes text in the charset the response declares, like React Nitro's native fetch. */
function withDeclaredCharset(response: Response): Response {
  const charset = charsetOf(response)
  if (charset === undefined) return response
  let decoder: TextDecoder
  try {
    decoder = new TextDecoder(charset)
  } catch {
    return response
  }
  const clone = response.clone.bind(response)
  Object.defineProperty(response, 'text', {
    configurable: true,
    value: async () => decoder.decode(await response.arrayBuffer()),
  })
  Object.defineProperty(response, 'clone', {
    configurable: true,
    value: () => withDeclaredCharset(clone()),
  })
  return response
}

function isByteBody(body: unknown): boolean {
  return body instanceof ArrayBuffer || ArrayBuffer.isView(body) || (body instanceof Blob && body.type === '')
}

/** Adding a content type to a cross-origin request would turn a simple request into a preflighted one. */
function isSameOrigin(input: RequestInfo | URL): boolean {
  if (typeof location === 'undefined') return true
  const url = input instanceof Request ? input.url : String(input)
  try {
    return new URL(url, location.href).origin === location.origin
  } catch {
    return false
  }
}

/**
 * Matches React Nitro's native fetch where browsers differ: byte bodies default to
 * `application/octet-stream`, and `text()` honors the response's declared charset.
 * Everything else is the browser's own fetch, including CORS.
 */
export function installNetworkingGlobals(): void {
  if (Reflect.get(globalThis, installed) === true) return
  Reflect.set(globalThis, installed, true)
  const browserFetch = globalThis.fetch.bind(globalThis)
  const preconnect: unknown = Reflect.get(globalThis.fetch, 'preconnect')
  const fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = init !== undefined && isByteBody(init.body) && isSameOrigin(input)
      ? new Headers(init.headers ?? (input instanceof Request ? input.headers : undefined))
      : undefined
    if (init === undefined || headers === undefined || headers.has('content-type')) return withDeclaredCharset(await browserFetch(input, init))
    headers.set('content-type', 'application/octet-stream')
    return withDeclaredCharset(await browserFetch(input, { ...init, headers: headers }))
  }
  if (typeof preconnect === 'function') Reflect.set(fetch, 'preconnect', preconnect)
  Reflect.set(globalThis, 'fetch', fetch)
}
