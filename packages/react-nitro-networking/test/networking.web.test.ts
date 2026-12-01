import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { installNetworkingGlobals } from '../src/installNetworkingGlobals.web'
import { RequestMethod } from '../src/RequestMethod'
import { FetchCancellation, Networking, WebSocket } from '../src/web/networking'

let server: ReturnType<typeof Bun.serve>
let base = ''

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request, current) {
      const url = new URL(request.url)
      if (url.pathname === '/ws' && current.upgrade(request, { data: undefined })) return undefined
      if (url.pathname === '/latin1') return new Response(Buffer.from('café', 'latin1'), { headers: { 'Content-Type': 'text/plain; charset=iso-8859-1' } })
      if (url.pathname === '/stream') {
        const encoder = new TextEncoder()
        return new Response(new ReadableStream({
          async start(controller) {
            for (const part of ['one', 'two', 'three']) {
              controller.enqueue(encoder.encode(part))
              await Bun.sleep(20)
            }
            controller.close()
          },
        }))
      }
      if (url.pathname === '/slow') {
        await Bun.sleep(500)
        return new Response('late')
      }
      return Response.json({ method: request.method, type: request.headers.get('content-type'), body: await request.text(), header: request.headers.get('x-test') })
    },
    websocket: {
      message(socket, message) {
        socket.send(message)
      },
    },
  })
  base = `http://localhost:${server.port}`
  installNetworkingGlobals()
})

afterAll(() => {
  server.stop(true)
})

describe('fetch on the web', () => {
  test('decodes text in the declared charset like native fetch', async () => {
    const response = await fetch(`${base}/latin1`)
    expect(await response.clone().text()).toBe('café')
    expect(await response.text()).toBe('café')
  })

  test('defaults byte bodies to application/octet-stream', async () => {
    const response = await fetch(`${base}/echo`, { method: 'POST', body: new Uint8Array([104, 105]) })
    const json: unknown = await response.json()
    expect(json).toEqual({ method: 'POST', type: 'application/octet-stream', body: 'hi', header: null })
  })

  test('keeps an explicit content type', async () => {
    const response = await fetch(`${base}/echo`, { method: 'POST', body: new Uint8Array([1]), headers: { 'Content-Type': 'image/png' } })
    const json: unknown = await response.json()
    expect(json).toMatchObject({ type: 'image/png' })
  })

  test('keeps the headers of a Request when adding the byte body type', async () => {
    const request = new Request(`${base}/echo`, { headers: { 'X-Test': 'kept' } })
    const response = await fetch(request, { method: 'POST', body: new Uint8Array([104, 105]) })
    const json: unknown = await response.json()
    expect(json).toEqual({ method: 'POST', type: 'application/octet-stream', body: 'hi', header: 'kept' })
  })
})

describe('Networking on the web', () => {
  test('sends methods, headers and bodies through the browser fetch', async () => {
    const response = await Networking.fetch(`${base}/echo`, { method: RequestMethod.PUT, body: 'x', headers: { 'X-Test': 'yes' } })
    expect(response.ok).toBe(true)
    expect(response.status).toBe(200)
    expect(response.headerEntries.some((header) => header.name === 'content-type')).toBe(true)
    const json = await response.json()
    expect(json).toMatchObject({ method: 'PUT', body: 'x', header: 'yes' })
  })

  test('accepts method names and rejects bodies on GET', async () => {
    const response = await Networking.fetch(`${base}/echo`, { method: 'DELETE' })
    expect(await response.json()).toMatchObject({ method: 'DELETE' })
    await expect(Networking.fetch(`${base}/echo`, { method: 'GET', body: 'no' })).rejects.toThrow('GET and HEAD requests cannot have a body.')
  })

  test('streams the body in chunks, after which other body reads reject', async () => {
    const response = await Networking.fetch(`${base}/stream`)
    const decoder = new TextDecoder()
    let text = ''
    for (let chunk = await response.readBodyChunk(); chunk !== undefined; chunk = await response.readBodyChunk()) {
      text += decoder.decode(chunk)
    }
    expect(text).toBe('onetwothree')
    await expect(response.text()).rejects.toThrow()
  })

  test('rejects pending and later chunk reads after the body is cancelled', async () => {
    const response = await Networking.fetch(`${base}/stream`)
    expect(await response.readBodyChunk()).toBeInstanceOf(ArrayBuffer)
    const pending = response.readBodyChunk()
    response.cancelBody()
    await expect(pending).rejects.toThrow('The response body was cancelled.')
    await expect(response.readBodyChunk()).rejects.toThrow('The response body was cancelled.')
  })

  test('cancels requests', async () => {
    const cancellation = new FetchCancellation()
    const request = Networking.fetch(`${base}/slow`, undefined, cancellation)
    setTimeout(() => cancellation.cancel(), 20)
    await expect(request).rejects.toThrow('The fetch was cancelled.')
    expect(cancellation.cancelled).toBe(true)
  })
})

describe('WebSocket on the web', () => {
  test('queues sends until open and echoes messages through listeners', async () => {
    const socket = new WebSocket(`ws://localhost:${server.port}/ws`)
    const received = new Promise<string | ArrayBuffer>((resolve) => {
      socket.addOnMessageReceivedListener(resolve)
    })
    await socket.send('hello')
    expect(await received).toBe('hello')
    const closed = new Promise<void>((resolve) => socket.addOnClosedListener(resolve))
    socket.close()
    await closed
  })
})

describe('WebSocket delivery rules', () => {
  test('buffers messages until the first listener and notifies late open and close listeners', async () => {
    const socket = new WebSocket(`ws://localhost:${server.port}/ws`)
    await socket.send('early')
    await Bun.sleep(50)
    let opened = 0
    socket.addOnOpenedListener(() => opened++)
    const message = await new Promise<string | ArrayBuffer>((resolve) => socket.addOnMessageReceivedListener(resolve))
    expect(message).toBe('early')
    await Bun.sleep(0)
    expect(opened).toBe(1)
    socket.close()
    let closed = 0
    socket.addOnClosedListener(() => closed++)
    await Bun.sleep(0)
    expect(closed).toBe(1)
    await expect(socket.send('late')).rejects.toThrow('The WebSocket is not open.')
  })

  test('reports connection failures to late error listeners before closing', async () => {
    const socket = new WebSocket('ws://localhost:1/nowhere')
    await new Promise<void>((resolve) => socket.addOnClosedListener(resolve))
    const error = await new Promise<Error>((resolve) => socket.addOnErrorListener(resolve))
    expect(error.message).toContain('failed')
  })
})
