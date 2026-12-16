import { describe, expect, it } from 'nitro-ui-harness'
import { BASE, rejectionOf } from './testServer'

// The runtime installs the WHATWG stream classes and the text streams, so libraries that build on them load.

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
