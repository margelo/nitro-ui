import { describe, expect, it } from 'nitro-ui-harness'
import { BASE, rejectionOf } from './testServer'

// The runtime installs the WHATWG stream classes and the text streams, so libraries that build on them load.
// Bodies made from a stream are read to their end before native networking sends them.

async function readAll<T>(stream: ReadableStream<T>): Promise<T[]> {
  const chunks: T[] = []
  const reader = stream.getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return chunks
    chunks.push(value)
  }
}

function streamOf<T>(chunks: readonly T[]): ReadableStream<T> {
  return new ReadableStream<T>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk)
      controller.close()
    },
  })
}

describe('Stream globals', () => {
  it('pipes through a TransformStream into a WritableStream', async () => {
    const written: string[] = []
    const upper = new TransformStream<string, string>({
      transform(chunk, controller) {
        controller.enqueue(chunk.toUpperCase())
      },
    })
    const sink = new WritableStream<string>({
      write(chunk) {
        written.push(chunk)
      },
    })
    await streamOf(['a', 'b']).pipeThrough(upper).pipeTo(sink)
    expect(written).toEqual(['A', 'B'])
  })

  it('measures chunks with the queuing strategies', () => {
    expect(new ByteLengthQueuingStrategy({ highWaterMark: 16 }).size(new Uint8Array(4))).toBe(4)
    expect(new CountQueuingStrategy({ highWaterMark: 16 }).size('any chunk')).toBe(1)
  })

  it('makes window and self the global object, as libraries that look for a browser expect', () => {
    expect(globalThis.window).toBe(globalThis)
    expect(globalThis.self).toBe(globalThis)
  })
})

describe('TextDecoderStream', () => {
  it('decodes a character split across chunks', async () => {
    // "€" is E2 82 AC in UTF-8.
    const text = await readAll(streamOf([new Uint8Array([0x61, 0xe2]), new Uint8Array([0x82, 0xac, 0x62])]).pipeThrough(new TextDecoderStream()))
    expect(text.join('')).toBe('a€b')
  })

  it('flushes an incomplete character at the end as U+FFFD', async () => {
    const text = await readAll(streamOf([new Uint8Array([0x61, 0xe2, 0x82])]).pipeThrough(new TextDecoderStream()))
    expect(text.join('')).toBe('a�')
  })

  it('reports its options', () => {
    const stream = new TextDecoderStream('utf-8', { fatal: true, ignoreBOM: true })
    expect(stream.encoding).toBe('utf-8')
    expect(stream.fatal).toBe(true)
    expect(stream.ignoreBOM).toBe(true)
  })

  it('errors on a chunk that is not bytes', async () => {
    // @ts-expect-error A text decoder only takes bytes.
    const stream = streamOf(['text']).pipeThrough(new TextDecoderStream())
    expect(await rejectionOf(readAll(stream))).toBeInstanceOf(TypeError)
  })

  it('decodes a fetched body as it arrives', async () => {
    // The server splits the multi-byte characters across chunks.
    const response = await fetch(`${BASE}/trickle?text=${encodeURIComponent('héllo wörld €')}&step=3&interval=5`)
    const body = response.body
    expect(body).not.toBeNull()
    if (body === null) return
    expect((await readAll(body.pipeThrough(new TextDecoderStream()))).join('')).toBe('héllo wörld €')
  })
})

describe('TextEncoderStream', () => {
  it('encodes strings as UTF-8', async () => {
    const chunks = await readAll(streamOf(['a', '€']).pipeThrough(new TextEncoderStream()))
    expect(chunks.map((chunk) => Array.from(chunk))).toEqual([[0x61], [0xe2, 0x82, 0xac]])
    expect(new TextEncoderStream().encoding).toBe('utf-8')
  })

  it('joins a surrogate pair split across chunks', async () => {
    // U+1F600 is the pair D83D DE00, and F0 9F 98 80 in UTF-8.
    const chunks = await readAll(streamOf(['a\ud83d', '\ude00']).pipeThrough(new TextEncoderStream()))
    expect(chunks.flatMap((chunk) => Array.from(chunk))).toEqual([0x61, 0xf0, 0x9f, 0x98, 0x80])
  })

  it('encodes a lone surrogate at the end as U+FFFD', async () => {
    const chunks = await readAll(streamOf(['\ud83d']).pipeThrough(new TextEncoderStream()))
    expect(chunks.flatMap((chunk) => Array.from(chunk))).toEqual([0xef, 0xbf, 0xbd])
  })
})

describe('Stream bodies', () => {
  const bytes = (text: string) => new TextEncoder().encode(text)

  it('reads a Response made from a stream', async () => {
    expect(await new Response(streamOf([bytes('ab'), bytes('c')])).text()).toBe('abc')
  })

  it('returns the stream it was made from as body', () => {
    const stream = streamOf([bytes('x')])
    expect(new Response(stream).body).toBe(stream)
  })

  it('reports bodyUsed once the stream is locked', () => {
    const response = new Response(streamOf([bytes('x')]))
    response.body?.getReader()
    expect(response.bodyUsed).toBe(true)
  })

  it('rejects text() while the stream is being read', async () => {
    const response = new Response(streamOf([bytes('x')]))
    response.body?.getReader()
    expect(await rejectionOf(response.text())).toBeInstanceOf(TypeError)
  })

  it('clones a stream body so both copies read all of it', async () => {
    const response = new Response(streamOf([bytes('ab'), bytes('c')]))
    const copy = response.clone()
    expect(await response.text()).toBe('abc')
    expect(await copy.text()).toBe('abc')
  })

  it('rejects a chunk that is not a Uint8Array', async () => {
    // @ts-expect-error A body stream must yield bytes.
    const response = new Response(streamOf(['text']))
    expect(await rejectionOf(response.text())).toBeInstanceOf(TypeError)
  })

  it('reads a non-stream body through body as one chunk', async () => {
    const chunks = await readAll(new Response('hello').body ?? streamOf([]))
    expect(chunks.map((chunk) => new TextDecoder().decode(chunk))).toEqual(['hello'])
  })

  it('marks a body used when its stream is cancelled', async () => {
    const response = new Response('hello')
    await response.body?.cancel()
    expect(response.bodyUsed).toBe(true)
  })

  it('sends a stream body with fetch', async () => {
    const response = await fetch(`${BASE}/post`, { method: 'POST', body: streamOf([bytes('hello '), bytes('stream')]) })
    expect(await response.json()).toMatchObject({ data: 'hello stream' })
  })

  it('sends a stream from another implementation with fetch', async () => {
    // Libraries can bring their own stream polyfill. Only getReader() is used.
    const chunks = [bytes('own '), bytes('stream')]
    const foreign = {
      getReader() {
        return {
          read: () => Promise.resolve(chunks.length === 0 ? { done: true as const, value: undefined } : { done: false as const, value: chunks.shift() }),
          releaseLock() {},
          cancel: () => Promise.resolve(),
          closed: Promise.resolve(undefined),
        }
      },
    }
    const response = await fetch(`${BASE}/post`, { method: 'POST', body: foreign })
    expect(await response.json()).toMatchObject({ data: 'own stream' })
  })
})
