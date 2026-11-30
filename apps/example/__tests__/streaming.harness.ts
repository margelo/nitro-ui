import { describe, expect, it } from 'react-nitro-harness'
import { Networking } from 'react-nitro-networking'
import { BASE, rejectionOf } from './testServer'

async function drain(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    size += value.byteLength
  }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return { bytes: bytes, chunks: chunks.length }
}

const ascii = (bytes: Uint8Array) => String.fromCharCode(...bytes)

describe('Fetch - Streaming body', () => {
  it('streams every byte of a large body', async () => {
    const res = await fetch(`${BASE}/bytes/1000000`)
    const body = res.body
    if (body === null) throw new Error('Expected a body')
    const { bytes } = await drain(body)
    expect(bytes.byteLength).toBe(1000000)
    expect(bytes[0]).toBe(0)
    expect(bytes[255]).toBe(255)
    expect(bytes[999999]).toBe(999999 % 256)
    expect(res.bodyUsed).toBe(true)
  })

  it('delivers chunks before the response finishes', async () => {
    const start = Date.now()
    const res = await fetch(`${BASE}/drip?count=5&interval=300`)
    const body = res.body
    if (body === null) throw new Error('Expected a body')
    const reader = body.getReader()
    const first = await reader.read()
    const firstAt = Date.now() - start
    expect(first.done).toBe(false)
    expect(firstAt).toBeLessThan(1000)
    let text = first.value ? ascii(first.value) : ''
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      text += ascii(value)
    }
    expect(Date.now() - start).toBeGreaterThan(1100)
    expect(text.split('\n').filter((line) => line !== '').length).toBe(5)
  })

  it('returns the same stream on each access and does not consume it until read', async () => {
    const res = await fetch(`${BASE}/get`)
    expect(res.body).toBe(res.body)
    expect(res.bodyUsed).toBe(false)
  })

  it('has no body for HEAD and 204', async () => {
    expect((await fetch(`${BASE}/get`, { method: 'HEAD' })).body).toBe(null)
    expect((await fetch(`${BASE}/status/204`)).body).toBe(null)
  })

  it('streams an empty body as an immediately closed stream', async () => {
    const res = await fetch(`${BASE}/bytes/0`)
    const body = res.body
    if (body === null) throw new Error('Expected a body')
    const { bytes } = await drain(body)
    expect(bytes.byteLength).toBe(0)
  })

  it('rejects text() after the body was streamed', async () => {
    const res = await fetch(`${BASE}/bytes/100`)
    const body = res.body
    if (body === null) throw new Error('Expected a body')
    await drain(body)
    const error = await rejectionOf(res.text())
    expect(error).toBeInstanceOf(TypeError)
  })

  it('rejects text() while the stream is locked', async () => {
    const res = await fetch(`${BASE}/bytes/100`)
    res.body?.getReader()
    const error = await rejectionOf(res.text())
    expect(error).toBeInstanceOf(TypeError)
  })

  it('errors the stream after text()', async () => {
    const res = await fetch(`${BASE}/bytes/100`)
    await res.text()
    const reader = res.body?.getReader()
    if (reader === undefined) throw new Error('Expected a body')
    await rejectionOf(reader.read())
  })

  it('cancelling the reader stops the request', async () => {
    const res = await fetch(`${BASE}/drip?count=50&interval=100`)
    const reader = res.body?.getReader()
    if (reader === undefined) throw new Error('Expected a body')
    await reader.read()
    await reader.cancel()
    const { done } = await reader.read()
    expect(done).toBe(true)
  })

  it('aborting the signal errors a pending read', async () => {
    const controller = new AbortController()
    const res = await fetch(`${BASE}/drip?count=50&interval=100`, { signal: controller.signal })
    const reader = res.body?.getReader()
    if (reader === undefined) throw new Error('Expected a body')
    await reader.read()
    const pending = reader.read().then(() => reader.read())
    controller.abort()
    const error = await rejectionOf(pending)
    expect(error instanceof Error ? error.name : '').toBe('AbortError')
  })

  it('reads chunks from the native Response directly', async () => {
    const res = await Networking.fetch(`${BASE}/bytes/70000`)
    let size = 0
    while (true) {
      const chunk = await res.readBodyChunk()
      if (chunk === undefined) break
      size += chunk.byteLength
    }
    expect(size).toBe(70000)
    expect(await res.readBodyChunk()).toBe(undefined)
    await rejectionOf(res.arrayBuffer())
  })

  it('streams a gzip body decoded', async () => {
    const res = await fetch(`${BASE}/text?phrase=hello&repeat=10000&gzip=1`)
    const body = res.body
    if (body === null) throw new Error('Expected a body')
    const { bytes } = await drain(body)
    expect(bytes.byteLength).toBe(50000)
  })
})
