// Ported from react-native-nitro-fetch's example/__tests__/fetch-api-compliance.harness.ts at 28a1efd
// (https://github.com/margelo/react-native-nitro-fetch). MIT License, Copyright (c) 2025 Szymon Kapala.
// See THIRD_PARTY_LICENSES.md.
//
// Left out: the redirect, cache and credentials options, since native networking always follows
// redirects, has no cache modes and only acts on `credentials: 'omit'`.
import { describe, expect, it } from 'nitro-ui-harness'
import { BASE, rejectionOf } from './testServer'

describe('Headers - Construction', () => {
  it('constructs from plain object', () => {
    const h = new Headers({
      'Content-Type': 'text/plain',
      'Accept': 'application/json',
    })
    expect(h.get('content-type')).toBe('text/plain')
    expect(h.get('accept')).toBe('application/json')
  })

  it('constructs from tuple array', () => {
    const h = new Headers([
      ['x-foo', 'bar'],
      ['x-baz', 'qux'],
    ])
    expect(h.get('x-foo')).toBe('bar')
    expect(h.get('x-baz')).toBe('qux')
  })

  it('constructs from another Headers instance', () => {
    const original = new Headers({ 'X-Custom': 'value' })
    const copy = new Headers(original)
    expect(copy.get('x-custom')).toBe('value')
  })

  it('constructs empty', () => {
    const h = new Headers()
    expect(h.has('anything')).toBe(false)
  })
})

describe('Headers - Mutation', () => {
  it('append() comma-combines values', () => {
    const h = new Headers({ Accept: 'text/html' })
    h.append('Accept', 'application/json')
    expect(h.get('accept')).toBe('text/html, application/json')
  })

  it('set() replaces existing value', () => {
    const h = new Headers({ Accept: 'text/html' })
    h.set('Accept', 'application/json')
    expect(h.get('accept')).toBe('application/json')
  })

  it('delete() removes header', () => {
    const h = new Headers({ 'X-Remove': 'yes' })
    expect(h.has('x-remove')).toBe(true)
    h.delete('X-Remove')
    expect(h.has('x-remove')).toBe(false)
  })

  it('getSetCookie() returns array of values', () => {
    const h = new Headers()
    h.append('Set-Cookie', 'a=1')
    h.append('Set-Cookie', 'b=2')
    expect(h.getSetCookie()).toEqual(['a=1', 'b=2'])
  })
})

describe('Headers - Iteration', () => {
  it('for...of iterates entries', () => {
    const h = new Headers({ 'X-A': '1', 'X-B': '2' })
    const pairs: [string, string][] = []
    for (const [key, value] of h) {
      pairs.push([key, value])
    }
    expect(pairs.length).toBe(2)
  })

  it('entries() yields [key, value] pairs', () => {
    const h = new Headers({ 'X-Test': 'val' })
    expect(Array.from(h.entries())).toEqual([['x-test', 'val']])
  })

  it('keys() yields header names', () => {
    const h = new Headers({ 'X-Key': 'v' })
    expect(Array.from(h.keys())).toEqual(['x-key'])
  })

  it('values() yields header values', () => {
    const h = new Headers({ 'X-Val': 'hello' })
    expect(Array.from(h.values())).toEqual(['hello'])
  })
})

describe('Headers - Case Insensitivity', () => {
  it('get/has/set/delete are all case-insensitive', () => {
    const h = new Headers({ 'Content-Type': 'text/plain' })
    expect(h.get('content-type')).toBe('text/plain')
    expect(h.get('CONTENT-TYPE')).toBe('text/plain')
    expect(h.has('Content-Type')).toBe(true)
    h.set('CONTENT-TYPE', 'application/json')
    expect(h.get('content-type')).toBe('application/json')
    h.delete('Content-Type')
    expect(h.has('content-type')).toBe(false)
  })
})

describe('Headers - Sorted Iteration', () => {
  it('keys() yields in alphabetical order', () => {
    const h = new Headers({ 'z-header': '1', 'a-header': '2', 'm-header': '3' })
    expect(Array.from(h.keys())).toEqual(['a-header', 'm-header', 'z-header'])
  })

  it('entries() yields in alphabetical order by key', () => {
    const h = new Headers({ 'x-beta': 'b', 'x-alpha': 'a' })
    expect(Array.from(h.entries())).toEqual([['x-alpha', 'a'], ['x-beta', 'b']])
  })

  it('values() yields in alphabetical key order', () => {
    const h = new Headers({ 'c-hdr': 'third', 'a-hdr': 'first', 'b-hdr': 'second' })
    expect(Array.from(h.values())).toEqual(['first', 'second', 'third'])
  })

  it('forEach() iterates in alphabetical order', () => {
    const h = new Headers({ 'z-key': 'z', 'a-key': 'a' })
    const order: string[] = []
    h.forEach((_value, key) => order.push(key))
    expect(order).toEqual(['a-key', 'z-key'])
  })

  it('[Symbol.iterator] yields in alphabetical order', () => {
    const h = new Headers({ delta: '4', alpha: '1', charlie: '3', bravo: '2' })
    const keys: string[] = []
    for (const [key] of h) {
      keys.push(key)
    }
    expect(keys).toEqual(['alpha', 'bravo', 'charlie', 'delta'])
  })
})

describe('Fetch - invalid request headers', () => {
  const invalid: Record<string, string>[] = [
    { 'X-A\r\nX-Injected': '1' },
    { 'bad name': '1' },
    { 'bad:name': '1' },
    { 'X-Bad': 'a\r\nX-Injected: 1' },
    { 'X-Bad': 'a\nb' },
    { 'X-Nul': 'a\u0000b' },
  ]

  it('rejects invalid header names and values with a TypeError', async () => {
    for (const headers of invalid) {
      const error = await rejectionOf(fetch(`${BASE}/headers`, { headers: headers }))
      const name = error instanceof Error ? error.name : String(error)
      expect(`${JSON.stringify(headers)} ${name}`).toBe(`${JSON.stringify(headers)} TypeError`)
    }
  })
})

describe('Fetch - body on GET and HEAD', () => {
  for (const method of ['GET', 'HEAD'] as const) {
    it(`${method} with a body rejects with a TypeError`, async () => {
      const error = await rejectionOf(fetch(`${BASE}/anything`, { method: method, body: 'x' }))
      expect(error).toBeInstanceOf(TypeError)
    })
  }

  it('init.method overrides the method of a Request', async () => {
    const res = await fetch(new Request(`${BASE}/anything`), { method: 'POST', body: 'x' })
    expect(await res.json()).toMatchObject({ method: 'POST', data: 'x' })
  })
})

describe('Response - bodyUsed tracking', () => {
  it('bodyUsed is false before consumption', async () => {
    const res = await fetch(`${BASE}/get`)
    expect(res.bodyUsed).toBe(false)
  })

  it('bodyUsed is true after text()', async () => {
    const res = await fetch(`${BASE}/get`)
    await res.text()
    expect(res.bodyUsed).toBe(true)
  })

  it('throws TypeError on re-read after text()', async () => {
    const res = await fetch(`${BASE}/get`)
    await res.text()
    expect(await rejectionOf(res.json())).toBeInstanceOf(TypeError)
  })

  it('bodyUsed is true after json()', async () => {
    const res = await fetch(`${BASE}/get`)
    await res.json()
    expect(res.bodyUsed).toBe(true)
  })

  it('bodyUsed is true after arrayBuffer()', async () => {
    const res = await fetch(`${BASE}/get`)
    await res.arrayBuffer()
    expect(res.bodyUsed).toBe(true)
  })
})

describe('Response - body ReadableStream', () => {
  it('body returns a ReadableStream', async () => {
    const res = await fetch(`${BASE}/get`)
    expect(res.body).toBeInstanceOf(ReadableStream)
  })

  it('body reader yields data', async () => {
    const res = await fetch(`${BASE}/get`)
    const reader = res.body?.getReader()
    const first = await reader?.read()
    expect(first?.done).toBe(false)
    expect(first?.value?.byteLength).toBeGreaterThan(0)
    await reader?.cancel()
  })
})

describe('Response - blob() and bytes()', () => {
  it('blob() returns Blob with correct size', async () => {
    const res = await fetch(`${BASE}/get`)
    const blob = await res.blob()
    expect(blob).toBeInstanceOf(Blob)
    expect(blob.size).toBeGreaterThan(0)
  })

  it('blob() takes its type from Content-Type', async () => {
    const res = await fetch(`${BASE}/image/png`)
    const blob = await res.blob()
    expect(blob.type).toBe('image/png')
  })

  it('bytes() returns Uint8Array', async () => {
    const res = await fetch(`${BASE}/get`)
    const bytes = await res.bytes()
    expect(bytes).toBeInstanceOf(Uint8Array)
    expect(bytes.length).toBeGreaterThan(0)
  })
})

describe('Response - type property', () => {
  it('normal response has type "basic"', async () => {
    const res = await fetch(`${BASE}/get`)
    expect(res.type).toBe('basic')
  })

  it('Response.error() has type "error"', () => {
    expect(Response.error().type).toBe('error')
  })
})

describe('Response - clone()', () => {
  it('clone() before consumption works', async () => {
    const res = await fetch(`${BASE}/get`)
    const cloned = res.clone()
    const text1 = await res.text()
    const text2 = await cloned.text()
    expect(text1).toBe(text2)
  })

  it('clone() after consumption throws TypeError', async () => {
    const res = await fetch(`${BASE}/get`)
    await res.text()
    expect(() => res.clone()).toThrow(TypeError)
  })
})

describe('Response - static methods', () => {
  it('Response.error() returns status 0', () => {
    const r = Response.error()
    expect(r.status).toBe(0)
    expect(r.ok).toBe(false)
  })

  it('Response.json() creates response with JSON body and content-type', async () => {
    const r = Response.json({ hello: 'world' })
    expect(r.status).toBe(200)
    expect(r.ok).toBe(true)
    expect(r.headers.get('content-type')).toBe('application/json')
    expect(await r.json()).toEqual({ hello: 'world' })
  })

  it('Response.json() respects custom status', () => {
    const r = Response.json({ err: true }, { status: 400 })
    expect(r.status).toBe(400)
    expect(r.ok).toBe(false)
  })

  it('Response.redirect() sets Location header', () => {
    const r = Response.redirect('https://example.com', 302)
    expect(r.status).toBe(302)
    expect(r.headers.get('location')).toBe('https://example.com/')
  })

  it('Response.redirect() throws for invalid status', () => {
    expect(() => Response.redirect('https://example.com', 200)).toThrow(RangeError)
  })
})

describe('Request - Construction', () => {
  it('constructs from string URL', () => {
    const req = new Request('https://example.com/api')
    expect(req.url).toBe('https://example.com/api')
    expect(req.method).toBe('GET')
  })

  it('constructs with init overrides', () => {
    const req = new Request('https://example.com', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    })
    expect(req.method).toBe('POST')
    expect(req.headers.get('content-type')).toBe('application/json')
  })

  it('constructs from another Request', () => {
    const original = new Request('https://example.com', {
      method: 'PUT',
      headers: { 'X-Custom': 'value' },
    })
    const copy = new Request(original)
    expect(copy.url).toBe('https://example.com/')
    expect(copy.method).toBe('PUT')
    expect(copy.headers.get('x-custom')).toBe('value')
  })

  it('init overrides Request properties', () => {
    const original = new Request('https://example.com', { method: 'PUT' })
    const modified = new Request(original, { method: 'DELETE' })
    expect(modified.method).toBe('DELETE')
  })
})

describe('Request - Properties', () => {
  it('method defaults to GET', () => {
    const req = new Request('https://example.com')
    expect(req.method).toBe('GET')
  })

  it('headers is a Headers instance', () => {
    const req = new Request('https://example.com', { headers: { 'X-Test': 'val' } })
    expect(req.headers).toBeInstanceOf(Headers)
    expect(req.headers.get('x-test')).toBe('val')
  })

  it('redirect defaults to "follow"', () => {
    const req = new Request('https://example.com')
    expect(req.redirect).toBe('follow')
  })
})

describe('Request - Body', () => {
  it('text() returns body string', async () => {
    const req = new Request('https://example.com', { method: 'POST', body: 'hello' })
    expect(await req.text()).toBe('hello')
    expect(req.bodyUsed).toBe(true)
  })

  it('json() parses body', async () => {
    const req = new Request('https://example.com', { method: 'POST', body: JSON.stringify({ x: 1 }) })
    expect(await req.json()).toEqual({ x: 1 })
  })

  it('clone() works before body consumption', async () => {
    const req = new Request('https://example.com', { method: 'POST', body: 'test' })
    const cloned = req.clone()
    expect(cloned.url).toBe(req.url)
    expect(cloned.method).toBe(req.method)
    expect(await cloned.text()).toBe('test')
    expect(await req.text()).toBe('test')
  })
})

describe('Request - Integration with fetch()', () => {
  it('fetch() accepts Request object', async () => {
    const res = await fetch(new Request(`${BASE}/get`))
    expect(res.status).toBe(200)
    expect(res.ok).toBe(true)
  })

  it('fetch() init overrides Request properties', async () => {
    const req = new Request(`${BASE}/post`, { method: 'GET' })
    const res = await fetch(req, {
      method: 'POST',
      body: '{}',
      headers: { 'Content-Type': 'application/json' },
    })
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ method: 'POST', url: expect.stringContaining('/post') })
  })

  it('fetch() reads body from Request when init.body is absent (ky pattern)', async () => {
    const req = new Request(`${BASE}/post`, {
      method: 'POST',
      body: JSON.stringify({ hello: 'world' }),
      headers: { 'Content-Type': 'application/json' },
    })
    const res = await fetch(req, {})
    expect(await res.json()).toMatchObject({ json: { hello: 'world' } })
  })

  it('fetch() init.body still wins over Request body', async () => {
    const req = new Request(`${BASE}/post`, {
      method: 'POST',
      body: JSON.stringify({ from: 'request' }),
      headers: { 'Content-Type': 'application/json' },
    })
    const res = await fetch(req, { body: JSON.stringify({ from: 'init' }) })
    expect(await res.json()).toMatchObject({ json: { from: 'init' } })
  })

  it('fetch() does not read Request body on GET/HEAD', async () => {
    const res = await fetch(new Request(`${BASE}/get`, { method: 'GET' }))
    expect(res.status).toBe(200)
  })
})

describe('Fetch - redirect option', () => {
  it('"follow" follows redirect (default)', async () => {
    const res = await fetch(`${BASE}/redirect/1`)
    expect(res.status).toBe(200)
    expect(res.redirected).toBe(true)
  })
})

describe('Response - Public Constructor', () => {
  it('new Response() creates empty 200 response', () => {
    const r = new Response()
    expect(r.status).toBe(200)
    expect(r.ok).toBe(true)
    expect(r.statusText).toBe('')
    expect(r.url).toBe('')
    expect(r.redirected).toBe(false)
    expect(r.type).toBe('default')
  })

  it('new Response(string) sets body', async () => {
    const r = new Response('hello world')
    expect(r.status).toBe(200)
    expect(await r.text()).toBe('hello world')
  })

  it('new Response(null) creates no-body response', async () => {
    const r = new Response(null)
    expect(r.body).toBeNull()
    expect(await r.text()).toBe('')
  })

  it('new Response(body, { status }) sets status', () => {
    const r = new Response(null, { status: 404 })
    expect(r.status).toBe(404)
    expect(r.ok).toBe(false)
  })

  it('new Response(body, { status: 204 }) is ok', () => {
    expect(new Response(null, { status: 204 }).ok).toBe(true)
  })

  it('new Response(body, { statusText }) sets statusText', () => {
    const r = new Response(null, { status: 404, statusText: 'Not Found' })
    expect(r.statusText).toBe('Not Found')
  })

  it('new Response(body, { headers }) sets headers', () => {
    const r = new Response('data', { headers: { 'X-Custom': 'test', 'Content-Type': 'text/plain' } })
    expect(r.headers.get('x-custom')).toBe('test')
    expect(r.headers.get('content-type')).toBe('text/plain')
  })

  it('new Response(json string) with json() works', async () => {
    const r = new Response(JSON.stringify({ a: 1, b: 2 }), { headers: { 'Content-Type': 'application/json' } })
    expect(await r.json()).toEqual({ a: 1, b: 2 })
  })

  it('new Response(string).arrayBuffer() works', async () => {
    const ab = await new Response('test').arrayBuffer()
    expect(ab.byteLength).toBe(4)
  })

  it('new Response(string).bytes() works', async () => {
    const bytes = await new Response('test').bytes()
    expect(bytes).toBeInstanceOf(Uint8Array)
    expect(bytes.length).toBe(4)
  })

  it('new Response(string).clone() works', async () => {
    const r = new Response('clone me')
    const cloned = r.clone()
    expect(await r.text()).toBe('clone me')
    expect(await cloned.text()).toBe('clone me')
  })

  it('bodyUsed tracking works on public constructor', async () => {
    const r = new Response('body')
    expect(r.bodyUsed).toBe(false)
    await r.text()
    expect(r.bodyUsed).toBe(true)
  })
})

describe('Fetch - Blob request body', () => {
  it('sends Blob body as string in POST', async () => {
    const blob = new Blob(['hello from blob'], { type: 'text/plain' })
    const res = await fetch(`${BASE}/post`, { method: 'POST', body: blob })
    expect(await res.json()).toMatchObject({ data: 'hello from blob' })
  })

  it('sends Blob body with JSON content', async () => {
    const blob = new Blob([JSON.stringify({ blob: true })], { type: 'application/json' })
    const res = await fetch(`${BASE}/post`, {
      method: 'POST',
      body: blob,
      headers: { 'Content-Type': 'application/json' },
    })
    expect(await res.json()).toMatchObject({ json: { blob: true } })
  })
})

describe('Response - binary body', () => {
  // PNG files always start with this 8-byte signature.
  const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

  it('arrayBuffer() returns the raw bytes of a binary response', async () => {
    const res = await fetch(`${BASE}/image/png`)
    const bytes = new Uint8Array(await res.arrayBuffer())
    expect(bytes.length).toBeGreaterThan(8)
    expect(Array.from(bytes.slice(0, 8))).toEqual(PNG_SIGNATURE)
  })

  it('arrayBuffer() returns the exact byte count for octet-stream', async () => {
    const res = await fetch(`${BASE}/bytes/256`)
    const buf = await res.arrayBuffer()
    expect(buf.byteLength).toBe(256)
  })

  it('bytes() returns the raw bytes of a binary response', async () => {
    const res = await fetch(`${BASE}/image/png`)
    const bytes = await res.bytes()
    expect(bytes).toBeInstanceOf(Uint8Array)
    expect(Array.from(bytes.slice(0, 8))).toEqual(PNG_SIGNATURE)
  })

  it('arrayBuffer() and bytes() agree on the same binary response', async () => {
    const fromArrayBuffer = new Uint8Array(await (await fetch(`${BASE}/bytes/128`)).arrayBuffer())
    const fromBytes = await (await fetch(`${BASE}/bytes/128`)).bytes()
    expect(Array.from(fromBytes)).toEqual(Array.from(fromArrayBuffer))
  })

  it('clone() preserves a binary body', async () => {
    const res = await fetch(`${BASE}/image/png`)
    const cloned = res.clone()
    const a = new Uint8Array(await res.arrayBuffer())
    const b = new Uint8Array(await cloned.arrayBuffer())
    expect(a.length).toBe(b.length)
    expect(Array.from(b.slice(0, 8))).toEqual(PNG_SIGNATURE)
  })
})

describe('Response - formData()', () => {
  it('parses a urlencoded network response', async () => {
    const res = await fetch(`${BASE}/form`)
    const form = await res.formData()
    expect(form.getAll('access_token')).toEqual(['tok_abc123'])
    expect(form.getAll('scope')).toEqual(['read write'])
    expect(form.getAll('note')).toEqual(['a&b=c'])
    expect(res.bodyUsed).toBe(true)
  })

  it('keeps repeated keys, empty values, and bare names', async () => {
    const res = new Response('a=1&a=2&b=&c&&d=x%2By', {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    })
    const form = await res.formData()
    expect(form.getAll('a')).toEqual(['1', '2'])
    expect(form.getAll('b')).toEqual([''])
    expect(form.getAll('c')).toEqual([''])
    expect(form.getAll('d')).toEqual(['x+y'])
  })

  it('leaves malformed percent escapes as-is', async () => {
    const res = new Response('pct=100%&bad=%zz', {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    })
    const form = await res.formData()
    expect(form.getAll('pct')).toEqual(['100%'])
    expect(form.getAll('bad')).toEqual(['%zz'])
  })

  it('parses a URLSearchParams body', async () => {
    const params = new URLSearchParams()
    params.append('q', 'two words')
    const form = await new Response(params).formData()
    expect(form.getAll('q')).toEqual(['two words'])
  })

  it('rejects a JSON body with a TypeError', async () => {
    const res = new Response('a=1', { headers: { 'Content-Type': 'application/json' } })
    expect(await rejectionOf(res.formData())).toBeInstanceOf(TypeError)
    expect(res.bodyUsed).toBe(true)
  })

  it('rejects a multipart body without parts with a TypeError', async () => {
    const res = new Response('a=1', { headers: { 'Content-Type': 'multipart/form-data; boundary=x' } })
    expect(await rejectionOf(res.formData())).toBeInstanceOf(TypeError)
    expect(res.bodyUsed).toBe(true)
  })
})

describe('Request - formData()', () => {
  it('parses a urlencoded body', async () => {
    const req = new Request('https://example.com', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'user=alice&msg=hi+there',
    })
    const form = await req.formData()
    expect(form.getAll('user')).toEqual(['alice'])
    expect(form.getAll('msg')).toEqual(['hi there'])
    expect(req.bodyUsed).toBe(true)
  })
})
