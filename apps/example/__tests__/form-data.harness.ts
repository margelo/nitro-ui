import { describe, expect, it } from 'nitro-ui-harness'
import { BASE } from './testServer'

// FormData keeps entries in insertion order, and fetch sends it as multipart/form-data, which native networking
// encodes. A Blob entry becomes a File, and a React Native file reference is kept for native networking to read.

describe('FormData - entries', () => {
  it('keeps appended entries in order, including repeated names', () => {
    const form = new FormData()
    form.append('a', '1')
    form.append('b', '2')
    form.append('a', '3')
    expect(form.get('a')).toBe('1')
    expect(form.getAll('a')).toEqual(['1', '3'])
    expect(Array.from(form.keys())).toEqual(['a', 'b', 'a'])
  })

  it('returns null and an empty list for a missing name', () => {
    const form = new FormData()
    expect(form.get('missing')).toBeNull()
    expect(form.getAll('missing')).toEqual([])
    expect(form.has('missing')).toBe(false)
  })

  it('delete() removes every entry with the name', () => {
    const form = new FormData()
    form.append('a', '1')
    form.append('b', '2')
    form.append('a', '3')
    form.delete('a')
    expect(Array.from(form.entries())).toEqual([['b', '2']])
  })

  it('set() replaces the first entry in place and removes later ones', () => {
    const form = new FormData()
    form.append('a', '1')
    form.append('b', '2')
    form.append('a', '3')
    form.set('a', 'new')
    expect(Array.from(form.entries())).toEqual([['a', 'new'], ['b', '2']])
  })

  it('set() appends a name that is not there yet', () => {
    const form = new FormData()
    form.append('a', '1')
    form.set('b', '2')
    expect(Array.from(form.entries())).toEqual([['a', '1'], ['b', '2']])
  })

  it('turns other values into strings', () => {
    const form = new FormData()
    // @ts-expect-error JavaScript callers can pass any value, which FormData converts to a string.
    form.append('n', 42)
    expect(form.get('n')).toBe('42')
  })

  it('rejects calls without enough arguments', () => {
    const form = new FormData()
    // @ts-expect-error append() needs a name and a value.
    expect(() => form.append('a')).toThrow(TypeError)
    // @ts-expect-error get() needs a name.
    expect(() => form.get()).toThrow(TypeError)
  })

  it('cannot be created from a form element', () => {
    // @ts-expect-error There are no form elements to read.
    expect(() => new FormData({})).toThrow(TypeError)
  })

  it('reports itself as FormData', () => {
    expect(Object.prototype.toString.call(new FormData())).toBe('[object FormData]')
  })
})

describe('FormData - files', () => {
  it('stores a Blob as a File named "blob" with its type', async () => {
    const form = new FormData()
    form.append('upload', new Blob(['data'], { type: 'text/plain' }))
    const value = form.get('upload')
    expect(value).toBeInstanceOf(File)
    if (!(value instanceof File)) return
    expect(value.name).toBe('blob')
    expect(value.type).toBe('text/plain')
    expect(await value.text()).toBe('data')
  })

  it('names a Blob with the filename argument', () => {
    const form = new FormData()
    form.append('upload', new Blob(['data']), 'data.bin')
    const value = form.get('upload')
    expect(value instanceof File ? value.name : value).toBe('data.bin')
  })

  it('keeps a File as it is without a filename', () => {
    const file = new File(['x'], 'x.txt')
    const form = new FormData()
    form.append('upload', file)
    expect(form.get('upload')).toBe(file)
  })

  it('renames a File with the filename argument and keeps its type and date', () => {
    const file = new File(['x'], 'x.txt', { type: 'text/plain', lastModified: 1234 })
    const form = new FormData()
    form.set('upload', file, 'renamed.txt')
    const value = form.get('upload')
    expect(value).toBeInstanceOf(File)
    if (!(value instanceof File)) return
    expect(value.name).toBe('renamed.txt')
    expect(value.type).toBe('text/plain')
    expect(value.lastModified).toBe(1234)
  })

  it('keeps a React Native file reference as it is', () => {
    const reference = { uri: 'file:///tmp/photo.jpg', name: 'photo.jpg', type: 'image/jpeg' }
    const form = new FormData()
    form.append('photo', reference)
    expect(form.get('photo')).toBe(reference)
  })

  it('renames a React Native file reference with the filename argument', () => {
    const named = { uri: 'file:///tmp/a.jpg', name: 'a.jpg', type: 'image/jpeg' }
    const fileNamed = { uri: 'file:///tmp/b.jpg', fileName: 'b.jpg' }
    const form = new FormData()
    form.append('photo', named, 'photo.jpg')
    form.set('scan', fileNamed, 'scan.jpg')
    expect(form.get('photo')).toEqual({ uri: 'file:///tmp/a.jpg', name: 'photo.jpg', fileName: 'photo.jpg', type: 'image/jpeg' })
    expect(form.get('scan')).toEqual({ uri: 'file:///tmp/b.jpg', name: 'scan.jpg', fileName: 'scan.jpg' })
    // The caller's object stays as it was.
    expect(named.name).toBe('a.jpg')
  })
})

describe('FormData - iteration', () => {
  it('iterates entries, keys and values in order', () => {
    const form = new FormData()
    form.append('a', '1')
    form.append('b', '2')
    expect(Array.from(form)).toEqual([['a', '1'], ['b', '2']])
    expect(Array.from(form.keys())).toEqual(['a', 'b'])
    expect(Array.from(form.values())).toEqual(['1', '2'])
  })

  it('forEach() passes the value, name and form', () => {
    const form = new FormData()
    form.append('a', '1')
    const calls: unknown[] = []
    form.forEach((value, name, owner) => calls.push([value, name, owner === form]))
    expect(calls).toEqual([['1', 'a', true]])
  })

  it('visits entries appended while iterating', () => {
    const form = new FormData()
    form.append('a', '1')
    const names: string[] = []
    for (const [name] of form) {
      names.push(name)
      if (name === 'a') form.append('b', '2')
    }
    expect(names).toEqual(['a', 'b'])
  })
})

describe('FormData - sent with fetch', () => {
  async function send(form: FormData): Promise<unknown> {
    const response = await fetch(`${BASE}/post`, { method: 'POST', body: form })
    return response.json()
  }

  it('sends a multipart body with a boundary in its Content-Type', async () => {
    const form = new FormData()
    form.append('title', 'Hello')
    const echoed = await send(form)
    expect(echoed).toMatchObject({ headers: { 'Content-Type': expect.stringMatching(/^multipart\/form-data; ?boundary=/) } })
    expect(echoed).toMatchObject({ data: expect.stringContaining('Content-Disposition: form-data; name="title"\r\n\r\nHello\r\n') })
  })

  it('sends a File with its name and type', async () => {
    const form = new FormData()
    form.append('file', new File(['file body'], 'notes.txt', { type: 'text/plain' }))
    expect(await send(form)).toMatchObject({
      data: expect.stringContaining('name="file"; filename="notes.txt"\r\nContent-Type: text/plain\r\n\r\nfile body\r\n'),
    })
  })

  it('sends a Blob as a file named blob, typed application/octet-stream when it has no type', async () => {
    const form = new FormData()
    form.append('upload', new Blob(['raw']))
    expect(await send(form)).toMatchObject({
      data: expect.stringContaining('name="upload"; filename="blob"\r\nContent-Type: application/octet-stream\r\n\r\nraw\r\n'),
    })
  })

  it('sends fields in the order they were appended', async () => {
    const form = new FormData()
    form.append('b', '2')
    form.append('a', '1')
    form.append('b', '3')
    const echoed = await send(form)
    const data = typeof echoed === 'object' && echoed !== null ? Reflect.get(echoed, 'data') : undefined
    const names = typeof data === 'string' ? Array.from(data.matchAll(/name="([^"]+)"\r\n\r\n([^\r]*)/g), (match) => `${match[1]}=${match[2]}`) : []
    expect(names).toEqual(['b=2', 'a=1', 'b=3'])
  })
})
