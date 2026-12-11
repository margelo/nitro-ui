import { describe, expect, it } from 'nitro-ui-harness'
import { BASE } from './testServer'

// Blob and File keep their bytes in JavaScript memory. These tests check the File API behavior that libraries
// rely on: parts joined in order, immutable bytes, and slices that index like Array.prototype.slice.

async function bytesOf(blob: Blob): Promise<number[]> {
  return Array.from(await blob.bytes())
}

describe('Blob - construction', () => {
  it('joins string, ArrayBuffer, typed array and Blob parts in order', async () => {
    const buffer = new Uint8Array([1, 2]).buffer
    const view = new Uint8Array([9, 3, 4, 9]).subarray(1, 3)
    const blob = new Blob(['a', buffer, view, new Blob(['b'])])
    expect(await bytesOf(blob)).toEqual([0x61, 1, 2, 3, 4, 0x62])
    expect(blob.size).toBe(6)
  })

  it('encodes string parts as UTF-8', async () => {
    const blob = new Blob(['é€'])
    expect(await bytesOf(blob)).toEqual([0xc3, 0xa9, 0xe2, 0x82, 0xac])
  })

  it('is empty without parts', async () => {
    expect(new Blob().size).toBe(0)
    expect(new Blob(null).size).toBe(0)
    expect(await new Blob([]).text()).toBe('')
  })

  it('copies its parts, so changing a part afterwards does not change the Blob', async () => {
    const source = new Uint8Array([1, 2, 3])
    const blob = new Blob([source])
    source[0] = 42
    expect(await bytesOf(blob)).toEqual([1, 2, 3])
  })

  it('rejects parts that are not iterable', () => {
    // @ts-expect-error A part list must be iterable.
    expect(() => new Blob(42)).toThrow(TypeError)
  })
})

describe('Blob - type', () => {
  it('lowercases the type', () => {
    expect(new Blob([], { type: 'Text/PLAIN' }).type).toBe('text/plain')
  })

  it('drops a type with characters outside printable ASCII', () => {
    expect(new Blob([], { type: 'text/plain\n' }).type).toBe('')
    expect(new Blob([], { type: 'text/plainé' }).type).toBe('')
  })

  it('defaults to an empty type', () => {
    expect(new Blob(['x']).type).toBe('')
  })
})

describe('Blob - line endings', () => {
  it('keeps line breaks by default', async () => {
    expect(await new Blob(['a\r\nb\rc']).text()).toBe('a\r\nb\rc')
  })

  it('converts CRLF and CR to LF with endings: "native"', async () => {
    expect(await new Blob(['a\r\nb\rc\nd'], { endings: 'native' }).text()).toBe('a\nb\nc\nd')
  })

  it('leaves binary parts alone with endings: "native"', async () => {
    const blob = new Blob([new Uint8Array([0x0d, 0x0a])], { endings: 'native' })
    expect(await bytesOf(blob)).toEqual([0x0d, 0x0a])
  })
})

describe('Blob - slice()', () => {
  const blob = new Blob(['0123456789'], { type: 'text/plain' })

  it('returns the whole Blob without arguments, with an empty type', async () => {
    const slice = blob.slice()
    expect(await slice.text()).toBe('0123456789')
    expect(slice.type).toBe('')
  })

  it('slices from start to end', async () => {
    expect(await blob.slice(2, 5).text()).toBe('234')
  })

  it('counts negative indexes from the end', async () => {
    expect(await blob.slice(-3).text()).toBe('789')
    expect(await blob.slice(-5, -2).text()).toBe('567')
  })

  it('clamps indexes to the Blob', async () => {
    expect(await blob.slice(-100, 100).text()).toBe('0123456789')
    expect(await blob.slice(8, 100).text()).toBe('89')
  })

  it('is empty when end comes before start', async () => {
    const slice = blob.slice(6, 2)
    expect(slice.size).toBe(0)
    expect(await slice.text()).toBe('')
  })

  it('takes a lowercased content type', () => {
    expect(blob.slice(0, 1, 'Application/Octet-Stream').type).toBe('application/octet-stream')
  })

  it('slices a slice', async () => {
    expect(await blob.slice(2, 8).slice(1, 3).text()).toBe('34')
  })
})

describe('Blob - reading', () => {
  it('text() decodes UTF-8', async () => {
    expect(await new Blob([new Uint8Array([0xe2, 0x82, 0xac])]).text()).toBe('€')
  })

  it('arrayBuffer() and bytes() return copies', async () => {
    const blob = new Blob([new Uint8Array([1, 2, 3])])
    const buffer = await blob.arrayBuffer()
    new Uint8Array(buffer)[0] = 42
    const bytes = await blob.bytes()
    bytes[1] = 42
    expect(await bytesOf(blob)).toEqual([1, 2, 3])
  })

  it('stream() yields the bytes and closes', async () => {
    const reader = new Blob(['abc']).stream().getReader()
    const first = await reader.read()
    expect(Array.from(first.value ?? [])).toEqual([0x61, 0x62, 0x63])
    expect((await reader.read()).done).toBe(true)
  })

  it('stream() of an empty Blob closes without a chunk', async () => {
    const reader = new Blob().stream().getReader()
    expect((await reader.read()).done).toBe(true)
  })

  it('reports itself as a Blob', () => {
    expect(Object.prototype.toString.call(new Blob())).toBe('[object Blob]')
  })
})

describe('File', () => {
  it('is a Blob with a name', async () => {
    const file = new File(['hi'], 'note.txt', { type: 'text/plain' })
    expect(file).toBeInstanceOf(Blob)
    expect(file.name).toBe('note.txt')
    expect(file.type).toBe('text/plain')
    expect(await file.text()).toBe('hi')
    expect(file.webkitRelativePath).toBe('')
    expect(Object.prototype.toString.call(file)).toBe('[object File]')
  })

  it('defaults lastModified to the current time', () => {
    const before = Date.now()
    const file = new File([], 'a')
    expect(file.lastModified).toBeGreaterThanOrEqual(before)
    expect(file.lastModified).toBeLessThanOrEqual(Date.now())
  })

  it('takes lastModified from the options', () => {
    expect(new File([], 'a', { lastModified: 1234 }).lastModified).toBe(1234)
  })

  it('requires a name', () => {
    // @ts-expect-error A File needs parts and a name.
    expect(() => new File(['x'])).toThrow(TypeError)
  })
})

describe('Blob - sent with fetch', () => {
  it('sends the bytes of a Blob with its type as Content-Type', async () => {
    const blob = new Blob(['a,b\n', new Uint8Array([1, 2])], { type: 'text/csv' })
    const response = await fetch(`${BASE}/post`, { method: 'POST', body: blob })
    expect(await response.json()).toMatchObject({ dataBase64: 'YSxiCgEC', headers: { 'Content-Type': 'text/csv' } })
  })

  it('sends a slice of a File', async () => {
    const file = new File(['hello world'], 'greeting.txt', { type: 'text/plain' })
    const response = await fetch(`${BASE}/post`, { method: 'POST', body: file.slice(6) })
    expect(await response.json()).toMatchObject({ data: 'world' })
  })
})
