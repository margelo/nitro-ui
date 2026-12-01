// An httpbin-style server for the networking harness tests in __tests__.
// It implements the endpoints those tests use, ported from the Express test server of
// react-native-nitro-fetch (MIT, see __tests__/THIRD_PARTY_LICENSES.md).
// `react-nitro test` starts it through `harness.servers` in app.json and forwards its port to Android devices.
import { Buffer } from 'node:buffer'

const port = Number(process.env.PORT ?? 9876)

// A 1x1 transparent PNG, which starts with the PNG signature.
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')

type SocketData = { path: string; params: URLSearchParams }

// httpbin reports request headers in Title-Case, like X-Test-Header.
function titleCase(name: string) {
  return name.split('-').map((part) => part === '' ? part : part[0]?.toUpperCase() + part.slice(1).toLowerCase()).join('-')
}

function headerRecord(request: Request) {
  const headers: Record<string, string> = {}
  request.headers.forEach((value, name) => {
    headers[titleCase(name)] = value
  })
  return headers
}

function baseInfo(request: Request, url: URL) {
  return {
    args: Object.fromEntries(url.searchParams),
    headers: headerRecord(request),
    origin: '127.0.0.1',
    url: request.url,
    method: request.method,
  }
}

async function echoBody(request: Request, url: URL) {
  const type = (request.headers.get('content-type') ?? '').toLowerCase()
  const bytes = Buffer.from(await request.arrayBuffer())
  const text = bytes.toString('utf8')
  let json: unknown = null
  if (type.includes('application/json') && text !== '') {
    try {
      json = JSON.parse(text)
    } catch {
      // Like httpbin, an invalid JSON body leaves `json` null.
    }
  }
  const form = type.includes('application/x-www-form-urlencoded') ? Object.fromEntries(new URLSearchParams(text)) : {}
  return Response.json({
    ...baseInfo(request, url),
    data: type.includes('application/x-www-form-urlencoded') ? '' : text,
    // Byte-exact copies, so binary bodies can be checked without UTF-8 decoding.
    dataBase64: bytes.toString('base64'),
    dataLength: bytes.length,
    json: json,
    form: form,
    files: {},
  })
}

function textBody(url: URL) {
  const phrase = url.searchParams.get('phrase') ?? ''
  const repeat = Math.max(0, Number.parseInt(url.searchParams.get('repeat') ?? '1', 10) || 0)
  const charset = url.searchParams.get('charset') ?? 'utf-8'
  const latin1 = /^"?iso-8859-1"?$/i.test(charset)
  let body = Buffer.from(phrase.repeat(repeat), latin1 ? 'latin1' : 'utf8')
  const invalid = url.searchParams.get('invalid')
  if (invalid !== null) body = Buffer.concat([body, Buffer.from(invalid, 'hex')])
  const headers = new Headers({ 'Content-Type': `text/plain; charset=${charset}`, 'Cache-Control': 'no-store' })
  if (url.searchParams.has('gzip')) {
    headers.set('Content-Encoding', 'gzip')
    return new Response(Bun.gzipSync(body), { headers: headers })
  }
  if (url.searchParams.has('chunked')) {
    // Bun sends a Content-Length for a stream that is complete up front, so each piece waits a tick.
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        for (let index = 0; index < body.length; index += 16384) {
          controller.enqueue(body.subarray(index, index + 16384))
          await Bun.sleep(0)
        }
        controller.close()
      },
    })
    return new Response(stream, { headers: headers })
  }
  return new Response(body, { headers: headers })
}

// Drip requests by `id`: whether the client went away before the last line.
const dripAborted = new Map<string, boolean>()

// Sends `count` lines of `size` bytes, `interval` milliseconds apart. `fail` drops the connection after that many lines.
function drip(request: Request, url: URL, server: Bun.Server<SocketData>) {
  const count = Number.parseInt(url.searchParams.get('count') ?? '5', 10)
  const interval = Number.parseInt(url.searchParams.get('interval') ?? '100', 10)
  const size = Math.max(1, Number.parseInt(url.searchParams.get('size') ?? '16', 10))
  const fail = url.searchParams.get('fail')
  const id = url.searchParams.get('id')
  if (id !== null) dripAborted.set(id, false)
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      for (let index = 0; index < count; index++) {
        if (index > 0) await Bun.sleep(interval)
        if (request.signal.aborted) {
          if (id !== null) dripAborted.set(id, true)
          return
        }
        if (fail !== null && index === Number.parseInt(fail, 10)) {
          // Goes idle past the connection timeout, so Bun drops the socket without ending the body.
          server.timeout(request, 1)
          await Bun.sleep(3000)
          return
        }
        controller.enqueue(Buffer.from(`${String(index).padStart(size - 1, '0')}\n`))
      }
      controller.close()
    },
  })
  return new Response(stream, { headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' } })
}

// Sends `text` as UTF-8, `step` bytes at a time, `interval` milliseconds apart, splitting multi-byte characters.
function trickle(url: URL) {
  const bytes = Buffer.from(url.searchParams.get('text') ?? '', 'utf8')
  const step = Math.max(1, Number.parseInt(url.searchParams.get('step') ?? '1', 10))
  const interval = Number.parseInt(url.searchParams.get('interval') ?? '20', 10)
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      for (let index = 0; index < bytes.length; index += step) {
        if (index > 0) await Bun.sleep(interval)
        controller.enqueue(bytes.subarray(index, index + step))
      }
      controller.close()
    },
  })
  // Without nosniff, URLSession holds back the first 512 bytes of text/plain to sniff the content type.
  return new Response(stream, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' } })
}

function delayed(request: Request, url: URL, seconds: number) {
  return new Promise<Response>((resolve) => {
    const timer = setTimeout(() => resolve(Response.json(baseInfo(request, url))), seconds * 1000)
    request.signal.addEventListener('abort', () => clearTimeout(timer))
  })
}

async function route(request: Request, server: Bun.Server<SocketData>): Promise<Response | undefined> {
  const url = new URL(request.url)
  const path = url.pathname
  const segments = path.split('/').filter((segment) => segment !== '')
  const [first, second] = segments

  if (first === 'ws') {
    if (server.upgrade(request, { data: { path: path, params: url.searchParams } })) return undefined
    return new Response('Expected a WebSocket upgrade', { status: 400 })
  }
  if (path === '/get') return Response.json(baseInfo(request, url))
  if (path === '/headers') return Response.json({ headers: headerRecord(request) })
  if (['post', 'put', 'patch', 'delete', 'anything'].includes(first ?? '')) return echoBody(request, url)
  if (first === 'status' && second !== undefined) {
    const status = Number.parseInt(second, 10)
    return new Response(null, { status: Number.isFinite(status) ? status : 200 })
  }
  if (first === 'charset' && second !== undefined) {
    return new Response(Buffer.from('café crème', 'latin1'), { headers: { 'Content-Type': `text/plain; charset=${decodeURIComponent(second)}` } })
  }
  if (first === 'redirect') {
    const remaining = Number.parseInt(second ?? '1', 10) || 1
    return new Response(null, { status: 302, headers: { Location: remaining > 1 ? `/redirect/${remaining - 1}` : '/get' } })
  }
  if (path === '/image/png') return new Response(png, { headers: { 'Content-Type': 'image/png' } })
  if (first === 'bytes') {
    const size = Math.max(0, Number.parseInt(second ?? '0', 10) || 0)
    const bytes = new Uint8Array(size)
    for (let index = 0; index < size; index++) bytes[index] = index % 256
    return new Response(bytes, { headers: { 'Content-Type': 'application/octet-stream' } })
  }
  if (path === '/text') return textBody(url)
  if (path === '/drip') return drip(request, url, server)
  if (path === '/drip/aborted') return Response.json({ aborted: dripAborted.get(url.searchParams.get('id') ?? '') ?? null })
  if (path === '/trickle') return trickle(url)
  if (first === 'delay') return delayed(request, url, Math.min(60, Math.max(0, Number.parseInt(second ?? '0', 10) || 0)))
  return new Response('Not found', { status: 404 })
}

// Browsers running the web harness load tests from another port, so cross-origin requests
// get CORS headers. Native clients send no Origin header and see the responses unchanged.
function allowOrigin(request: Request, response: Response | undefined) {
  const origin = request.headers.get('origin')
  if (origin === null || response === undefined) return response
  const headers = new Headers(response.headers)
  headers.set('Access-Control-Allow-Origin', origin)
  headers.set('Access-Control-Expose-Headers', '*')
  headers.append('Vary', 'Origin')
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers: headers })
}

const server = Bun.serve<SocketData>({
  port: port,
  hostname: '0.0.0.0',
  async fetch(request, server) {
    const origin = request.headers.get('origin')
    const method = request.headers.get('access-control-request-method')
    if (request.method === 'OPTIONS' && origin !== null && method !== null) {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': origin,
          'Access-Control-Allow-Methods': method,
          'Access-Control-Allow-Headers': request.headers.get('access-control-request-headers') ?? '*',
          'Access-Control-Max-Age': '600',
        },
      })
    }
    return allowOrigin(request, await route(request, server))
  },
  websocket: {
    open(socket) {
      const delay = Number(socket.data.params.get('delay') ?? 200)
      if (socket.data.path === '/ws/close') {
        const code = Number(socket.data.params.get('code') ?? 1011)
        const reason = socket.data.params.get('reason') ?? 'server shutdown'
        setTimeout(() => socket.close(code, reason), delay)
      } else if (socket.data.path === '/ws/kill') {
        // Drops the connection without a close frame.
        setTimeout(() => socket.terminate(), delay)
      }
    },
    message(socket, message) {
      socket.send(message)
    },
  },
})

console.log(`Test server listening on ${server.url}`)
