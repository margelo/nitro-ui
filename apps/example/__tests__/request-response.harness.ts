import { describe, expect, it } from 'nitro-ui-harness'
import { BASE, rejectionOf } from './testServer'

// Request and Response follow the Fetch standard, so libraries such as ky, axios' fetch adapter and Firebase can
// build and inspect them. fetch-api-compliance.harness.ts has the common cases. These are the edges: validation,
// the Content-Type a body implies, who owns a body, and the options a Request keeps.

function errorName(error: unknown): string {
  return error instanceof Error ? error.name : String(error)
}

describe('Response - validation', () => {
  for (const status of [0, 199, 600, 200.5]) {
    it(`rejects status ${status} with a RangeError`, () => {
      expect(() => new Response(null, { status: status })).toThrow(RangeError)
    })
  }

  for (const status of [204, 205, 304]) {
    it(`rejects a body with status ${status}`, () => {
      expect(() => new Response('x', { status: status })).toThrow(TypeError)
    })
  }

  it('rejects a status text with a line break', () => {
    expect(() => new Response(null, { statusText: 'OK\r\nX-Injected: 1' })).toThrow(TypeError)
  })

  it('Response.json() rejects a value JSON cannot represent', () => {
    expect(() => Response.json(undefined)).toThrow(TypeError)
  })

  it('Response.json() keeps a Content-Type from its options', () => {
    const response = Response.json({}, { headers: { 'Content-Type': 'application/vnd.api+json' } })
    expect(response.headers.get('content-type')).toBe('application/vnd.api+json')
  })

  it('Response.redirect() accepts each redirect status and a URL object', () => {
    for (const status of [301, 302, 303, 307, 308]) {
      expect(Response.redirect(new URL('https://example.com/next'), status).headers.get('location')).toBe('https://example.com/next')
    }
  })

  it('reports itself as a Response', () => {
    expect(Object.prototype.toString.call(new Response())).toBe('[object Response]')
  })
})

describe('Body - Content-Type', () => {
  it('derives text/plain from a string', () => {
    expect(new Response('x').headers.get('content-type')).toBe('text/plain;charset=UTF-8')
  })

  it('derives a urlencoded type from URLSearchParams', () => {
    expect(new Response(new URLSearchParams('a=1')).headers.get('content-type')).toBe('application/x-www-form-urlencoded;charset=UTF-8')
  })

  it('takes the type of a Blob', () => {
    expect(new Response(new Blob(['x'], { type: 'image/png' })).headers.get('content-type')).toBe('image/png')
  })

  it('sets none for bytes or an untyped Blob', () => {
    expect(new Response(new ArrayBuffer(1)).headers.has('content-type')).toBe(false)
    expect(new Response(new Blob(['x'])).headers.has('content-type')).toBe(false)
  })

  it('keeps a Content-Type that was given', () => {
    const response = new Response('x', { headers: { 'Content-Type': 'text/html' } })
    expect(response.headers.get('content-type')).toBe('text/html')
  })

  it('applies to a Request body too', () => {
    const request = new Request('https://example.com', { method: 'POST', body: 'x' })
    expect(request.headers.get('content-type')).toBe('text/plain;charset=UTF-8')
  })
})

describe('Body - reading', () => {
  it('copies an ArrayBuffer body, so later changes do not reach it', async () => {
    const source = new Uint8Array([1, 2, 3])
    const response = new Response(source.buffer)
    source[0] = 42
    expect(Array.from(await response.bytes())).toEqual([1, 2, 3])
  })

  it('reads only the range of a typed array view', async () => {
    const view = new Uint8Array([9, 1, 2, 9]).subarray(1, 3)
    expect(Array.from(await new Response(view).bytes())).toEqual([1, 2])
  })

  it('blob() takes its type from Content-Type', async () => {
    const blob = await new Response('x', { headers: { 'Content-Type': 'text/csv' } }).blob()
    expect(blob.type).toBe('text/csv')
    expect(await blob.text()).toBe('x')
  })

  it('blob() of a response without a body is empty', async () => {
    expect((await new Response(null).blob()).size).toBe(0)
  })

  it('json() of an empty body rejects with a SyntaxError', async () => {
    expect(await rejectionOf(new Response(null).json())).toBeInstanceOf(SyntaxError)
  })

  it('reads a Blob body', async () => {
    expect(await new Response(new Blob(['from ', 'blob'])).text()).toBe('from blob')
  })

  it('clone() keeps status and headers, and copies the headers', async () => {
    const response = new Response('x', { status: 201, statusText: 'Created', headers: { 'X-A': '1' } })
    const copy = response.clone()
    copy.headers.set('X-A', '2')
    expect(copy.status).toBe(201)
    expect(copy.statusText).toBe('Created')
    expect(response.headers.get('x-a')).toBe('1')
    expect(await copy.text()).toBe('x')
  })
})

describe('Request - URL and method', () => {
  it('normalizes the URL', () => {
    expect(new Request('https://Example.com').url).toBe('https://example.com/')
  })

  it('rejects a URL it cannot parse', () => {
    expect(() => new Request('not a url')).toThrow(TypeError)
  })

  it('uppercases the standard methods only', () => {
    expect(new Request('https://example.com', { method: 'post' }).method).toBe('POST')
    expect(new Request('https://example.com', { method: 'delete' }).method).toBe('DELETE')
    expect(new Request('https://example.com', { method: 'patch' }).method).toBe('patch')
    expect(new Request('https://example.com', { method: 'PROPFIND' }).method).toBe('PROPFIND')
  })

  it('rejects an invalid method', () => {
    expect(() => new Request('https://example.com', { method: 'bad method' })).toThrow(TypeError)
  })

  for (const method of ['CONNECT', 'trace', 'TRACK']) {
    it(`rejects the forbidden method ${method}`, () => {
      expect(() => new Request('https://example.com', { method: method })).toThrow(TypeError)
    })
  }

  for (const method of ['GET', 'HEAD']) {
    it(`rejects a ${method} request with a body`, () => {
      expect(() => new Request('https://example.com', { method: method, body: 'x' })).toThrow(TypeError)
    })
  }
})

describe('Request - options', () => {
  it('has the standard defaults', () => {
    const request = new Request('https://example.com')
    expect({
      credentials: request.credentials,
      cache: request.cache,
      mode: request.mode,
      referrer: request.referrer,
      referrerPolicy: request.referrerPolicy,
      integrity: request.integrity,
      keepalive: request.keepalive,
      destination: request.destination,
      body: request.body,
      bodyUsed: request.bodyUsed,
    }).toEqual({
      credentials: 'same-origin',
      cache: 'default',
      mode: 'cors',
      referrer: 'about:client',
      referrerPolicy: '',
      integrity: '',
      keepalive: false,
      destination: '',
      body: null,
      bodyUsed: false,
    })
  })

  it('keeps the options it was given and copies them to a new Request', () => {
    const original = new Request('https://example.com', {
      credentials: 'omit',
      cache: 'no-store',
      mode: 'no-cors',
      redirect: 'manual',
      keepalive: true,
    })
    const copy = new Request(original)
    expect([copy.credentials, copy.cache, copy.mode, copy.redirect, copy.keepalive]).toEqual(['omit', 'no-store', 'no-cors', 'manual', true])
  })

  it('has a signal that never aborts when none is given', () => {
    const signal = new Request('https://example.com').signal
    expect(signal).toBeInstanceOf(AbortSignal)
    expect(signal.aborted).toBe(false)
  })

  it('keeps the signal it was given and passes it to a new Request', () => {
    const controller = new AbortController()
    const request = new Request('https://example.com', { signal: controller.signal })
    expect(request.signal).toBe(controller.signal)
    expect(new Request(request).signal).toBe(controller.signal)
  })

  it('reports itself as a Request', () => {
    expect(Object.prototype.toString.call(new Request('https://example.com'))).toBe('[object Request]')
  })
})

describe('Request - body ownership', () => {
  it('a new Request takes over the body of the one it copies', async () => {
    const original = new Request('https://example.com', { method: 'POST', body: 'x' })
    const copy = new Request(original)
    expect(original.bodyUsed).toBe(true)
    expect(await rejectionOf(original.text())).toBeInstanceOf(TypeError)
    expect(await copy.text()).toBe('x')
  })

  it('a new body in the options leaves the original body alone', async () => {
    const original = new Request('https://example.com', { method: 'POST', body: 'x' })
    const copy = new Request(original, { body: 'y' })
    expect(await original.text()).toBe('x')
    expect(await copy.text()).toBe('y')
  })

  it('cannot copy a Request whose body was read', async () => {
    const original = new Request('https://example.com', { method: 'POST', body: 'x' })
    await original.text()
    expect(() => new Request(original)).toThrow(TypeError)
  })

  it('cannot clone a Request whose body was read', async () => {
    const request = new Request('https://example.com', { method: 'POST', body: 'x' })
    await request.text()
    expect(() => request.clone()).toThrow(TypeError)
  })

  it('reads a Request body as a Blob with its Content-Type', async () => {
    const request = new Request('https://example.com', { method: 'POST', body: 'x', headers: { 'Content-Type': 'text/csv' } })
    const blob = await request.blob()
    expect(blob.type).toBe('text/csv')
  })
})

describe('Request - with fetch', () => {
  it('sending a Request uses its body, so it cannot be sent again', async () => {
    const request = new Request(`${BASE}/post`, { method: 'POST', body: 'x' })
    await (await fetch(request)).text()
    expect(request.bodyUsed).toBe(true)
    expect(await rejectionOf(fetch(request))).toBeInstanceOf(TypeError)
  })

  it('a clone can be sent after the original', async () => {
    const request = new Request(`${BASE}/post`, { method: 'POST', body: 'x' })
    const copy = request.clone()
    await (await fetch(request)).text()
    expect(await (await fetch(copy)).json()).toMatchObject({ data: 'x' })
  })

  it('sends the headers and derived Content-Type of a Request', async () => {
    const request = new Request(`${BASE}/post`, { method: 'POST', body: 'x', headers: { 'X-Test': 'yes' } })
    const body = await (await fetch(request)).json()
    expect(body).toMatchObject({ headers: { 'X-Test': 'yes', 'Content-Type': 'text/plain;charset=UTF-8' } })
  })

  it('rejects with an AbortError when the Request signal is already aborted', async () => {
    const controller = new AbortController()
    controller.abort()
    const error = await rejectionOf(fetch(new Request(`${BASE}/get`, { signal: controller.signal })))
    expect(errorName(error)).toBe('AbortError')
  })

  it('rejects with an AbortError when the Request signal aborts during the fetch', async () => {
    const controller = new AbortController()
    const pending = fetch(new Request(`${BASE}/delay/10`, { signal: controller.signal }))
    controller.abort()
    expect(errorName(await rejectionOf(pending))).toBe('AbortError')
  })
})
