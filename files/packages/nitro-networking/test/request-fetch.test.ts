import { describe, expect, test } from 'bun:test'
import { ReadableStream } from 'web-streams-polyfill'
import { fetch } from '../src/fetch'
import { Request } from '../src/Request'
import { Response } from '../src/Response'
import { FormData } from '../src/FormData'
import { Blob, File } from '../src/Blob'
import { AbortController } from '../src/AbortController'
import { RequestMethod } from '../src/index'

const U = 'https://t.test'
const enc = (s: string) => new TextEncoder().encode(s)
const calls = (): any[] => (globalThis as any).__nativeCalls
const last = () => calls()[calls().length - 1]

function streamOf(parts: string[]) {
  return new ReadableStream<Uint8Array>({ start(c) { for (const p of parts) c.enqueue(enc(p)); c.close() } })
}
async function readText(stream: any): Promise<string> {
  const reader = stream.getReader()
  let out = ''
  const dec = new TextDecoder()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return out + dec.decode()
    out += dec.decode(value, { stream: true })
  }
}
async function rejectionOf(p: Promise<unknown>): Promise<unknown> {
  try { await p; return 'resolved' } catch (e) { return e }
}

describe('fetch with a Request', () => {
  test('sends method, headers, derived Content-Type and body; uses the body; resend rejects', async () => {
    const req = new Request(`${U}/post`, { method: 'POST', body: 'x', headers: { 'X-Test': 'yes' } })
    const echo: any = await (await fetch(req)).json()
    expect(echo.method).toBe('POST')
    expect(echo.data).toBe('x')
    expect(echo.headers['x-test']).toBe('yes')
    expect(echo.headers['content-type']).toBe('text/plain;charset=UTF-8')
    expect(req.bodyUsed).toBe(true)
    expect(await rejectionOf(fetch(req))).toBeInstanceOf(TypeError)
  })

  test('init method and body override a GET Request', async () => {
    const echo: any = await (await fetch(new Request(`${U}/post`), { method: 'POST', body: 'y' })).json()
    expect([echo.method, echo.data]).toEqual(['POST', 'y'])
  })

  test('numeric RequestMethod in init with a Request', async () => {
    const echo: any = await (await fetch(new Request(`${U}/put`), { method: RequestMethod.PUT, body: 'z' })).json()
    expect([echo.method, echo.data]).toEqual(['PUT', 'z'])
  })

  test('fetch(req, {}) sends the request body (ky pattern) and uses the original', async () => {
    const req = new Request(`${U}/post`, { method: 'POST', body: '{"a":1}', headers: { 'Content-Type': 'application/json' } })
    const echo: any = await (await fetch(req, {})).json()
    expect(echo.data).toBe('{"a":1}')
    expect(echo.headers['content-type']).toBe('application/json')
    expect(req.bodyUsed).toBe(true)
  })

  test('a stream Request body is read to its end', async () => {
    const echo: any = await (await fetch(new Request(`${U}/post`, { method: 'POST', body: streamOf(['hello ', 'stream']) }))).json()
    expect(echo.data).toBe('hello stream')
  })

  test('a foreign stream with fetch(url, init)', async () => {
    const chunks = [enc('own '), enc('stream')]
    const foreign = { getReader() { return { read: () => Promise.resolve(chunks.length === 0 ? { done: true, value: undefined } : { done: false, value: chunks.shift() }), releaseLock() {}, cancel: () => Promise.resolve(), closed: Promise.resolve(undefined) } } }
    const echo: any = await (await fetch(`${U}/post`, { method: 'POST', body: foreign as any })).json()
    expect(echo.data).toBe('own stream')
  })

  test('a FormData Request body reaches native networking as parts', async () => {
    const form = new FormData()
    form.append('title', 'Hello')
    form.append('file', new File(['file body'], 'a.txt', { type: 'text/plain' }))
    const echo: any = await (await fetch(new Request(`${U}/echo`, { method: 'POST', body: form }))).json()
    expect(echo.form).toEqual([
      { name: 'title', value: 'Hello' },
      { name: 'file', fileName: 'a.txt', mimeType: 'text/plain', bytes: 'file body' },
    ])
  })

  test('a Blob Request body is sent as bytes with its type', async () => {
    const echo: any = await (await fetch(new Request(`${U}/post`, { method: 'POST', body: new Blob(['blob text'], { type: 'text/csv' }) }))).json()
    expect(echo.data).toBe('blob text')
    expect(echo.headers['content-type']).toBe('text/csv')
  })

  test('a clone can be sent after the original', async () => {
    const req = new Request(`${U}/post`, { method: 'POST', body: 'x' })
    const copy = req.clone()
    await (await fetch(req)).text()
    expect(((await (await fetch(copy)).json()) as any).data).toBe('x')
  })

  test('an aborted Request signal rejects with AbortError and sends nothing', async () => {
    const controller = new AbortController()
    controller.abort()
    const before = calls().length
    const error: any = await rejectionOf(fetch(new Request(`${U}/get`, { signal: controller.signal })))
    expect(error?.name).toBe('AbortError')
    expect(calls().length).toBe(before)
  })

  test('fetch(url, init) still sends a plain body', async () => {
    const echo: any = await (await fetch(`${U}/post`, { method: 'POST', body: 'plain' })).json()
    expect(echo.data).toBe('plain')
  })
})

describe('fetched Response', () => {
  test('body streams native chunks and marks the body used', async () => {
    const ref = await (await fetch(`${U}/get`)).text()
    const res = await fetch(`${U}/get`)
    expect(await readText(res.body)).toBe(ref)
    expect(res.bodyUsed).toBe(true)
  })

  test('clone after body was accessed: both copies read the whole body', async () => {
    const res = await fetch(`${U}/get`)
    const stream = res.body
    const copy = res.clone()
    const a = await readText(stream)
    const b = await copy.text()
    expect(a.length).toBeGreaterThan(0)
    expect(a).toBe(b)
  })

  test('HEAD and 204 responses have a null body', async () => {
    expect((await fetch(`${U}/get`, { method: 'HEAD' })).body).toBeNull()
    expect((await fetch(`${U}/204`)).body).toBeNull()
  })

  test('text() after getReader() rejects', async () => {
    const res = await fetch(`${U}/get`)
    res.body?.getReader()
    expect(await rejectionOf(res.text())).toBeInstanceOf(TypeError)
  })

  test('a fetched body piped into a new Request is sent whole', async () => {
    const ref = await (await fetch(`${U}/source`)).text()
    const upstream = await fetch(`${U}/source`)
    const echo: any = await (await fetch(new Request(`${U}/post`, { method: 'POST', body: upstream.body as any }))).json()
    expect(echo.data).toBe(ref)
    expect(upstream.bodyUsed).toBe(true)
  })
})

describe('edge probes', () => {
  test('stream Response: clone after body getter, both copies read all', async () => {
    const r = new Response(streamOf(['ab', 'c']))
    void r.body
    const c = r.clone()
    expect(await r.text()).toBe('abc')
    expect(await c.text()).toBe('abc')
  })

  test('Request with a stream body: clone, then send both', async () => {
    const req = new Request(`${U}/post`, { method: 'POST', body: streamOf(['s1', 's2']) })
    const copy = req.clone()
    expect(((await (await fetch(req)).json()) as any).data).toBe('s1s2')
    expect(((await (await fetch(copy)).json()) as any).data).toBe('s1s2')
  })

  test('multipart: a part containing --boundary not after CRLF', async () => {
    const body = '--XYZ\r\nContent-Disposition: form-data; name="a"\r\n\r\nfoo--XYZbar\r\n--XYZ--\r\n'
    const headers = { 'Content-Type': 'multipart/form-data; boundary=XYZ' }
    try {
      const ref = await new (globalThis as any).Response(body, { headers }).formData()
      console.log('[reference Bun] a =', JSON.stringify(ref.get('a')))
    } catch (e) { console.log('[reference Bun] rejected', String(e)) }
    const result: any = await rejectionOf(new Response(body, { headers }).formData())
    console.log('[nitro] result =', result instanceof FormData ? JSON.stringify(result.get('a')) : String(result))
    expect(result).toBeInstanceOf(FormData)
    expect(result.get('a')).toBe('foo--XYZbar')
  })

  test('new Request(req, { body: null }) keeps the input body (Fetch spec step inputOrInitBody)', async () => {
    const ref = await new (globalThis as any).Request(new (globalThis as any).Request(`${U}/p`, { method: 'POST', body: 'x' }), { body: null }).text()
    console.log('[reference Bun] text =', JSON.stringify(ref))
    const original = new Request(`${U}/p`, { method: 'POST', body: 'x' })
    const copy = new Request(original, { body: null })
    expect(await copy.text()).toBe('x')
  })

  test('formData() of a FormData body with an overridden text/plain Content-Type rejects', async () => {
    const form = new FormData()
    form.append('a', '1')
    const r = new Response(form, { headers: { 'Content-Type': 'text/plain' } })
    expect(await rejectionOf(r.formData())).toBeInstanceOf(TypeError)
  })
})
