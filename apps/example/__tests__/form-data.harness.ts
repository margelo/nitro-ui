import { describe, expect, it } from 'nitro-ui-harness'
import { BASE, rejectionOf } from './testServer'

// FormData keeps entries in insertion order. A Request or Response encodes it as multipart/form-data in JavaScript
// when it is read, and native networking encodes it itself when it is sent. formData() parses both encodings back.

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

describe('FormData - multipart bodies', () => {
  function sampleForm() {
    const form = new FormData()
    form.append('title', 'Hello')
    form.append('file', new File(['file body'], 'notes.txt', { type: 'text/plain' }))
    return form
  }

  it('sets a multipart Content-Type with a boundary', () => {
    const response = new Response(sampleForm())
    expect(response.headers.get('content-type')).toMatch(/^multipart\/form-data; boundary=\S+$/)
  })

  it('encodes fields and files with the boundary from the Content-Type', async () => {
    const response = new Response(sampleForm())
    const boundary = response.headers.get('content-type')?.split('boundary=')[1]
    expect(await response.text()).toBe(
      `--${boundary}\r\nContent-Disposition: form-data; name="title"\r\n\r\nHello\r\n` +
      `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="notes.txt"\r\nContent-Type: text/plain\r\n\r\nfile body\r\n` +
      `--${boundary}--\r\n`,
    )
  })

  it('gives a file without a type the octet-stream type', async () => {
    const form = new FormData()
    form.append('file', new Blob(['x']))
    expect(await new Response(form).text()).toContain('filename="blob"\r\nContent-Type: application/octet-stream\r\n')
  })

  it('escapes quotes and line breaks in names and filenames', async () => {
    const form = new FormData()
    form.append('a"b\nc', new File(['x'], 'q"\r.txt'))
    expect(await new Response(form).text()).toContain('name="a%22b%0D%0Ac"; filename="q%22%0D%0A.txt"')
  })

  it('turns line breaks in values into CRLF', async () => {
    const form = new FormData()
    form.append('text', 'a\nb\rc')
    expect(await new Response(form).text()).toContain('\r\n\r\na\r\nb\r\nc\r\n')
  })

  it('reads back as the same entries with formData()', async () => {
    const form = await new Response(sampleForm()).formData()
    expect(form.get('title')).toBe('Hello')
    const file = form.get('file')
    expect(file).toBeInstanceOf(File)
    if (!(file instanceof File)) return
    expect(file.name).toBe('notes.txt')
    expect(file.type).toBe('text/plain')
    expect(await file.text()).toBe('file body')
  })

  it('copies the form, so later changes do not reach the body', async () => {
    const form = new FormData()
    form.append('a', '1')
    const request = new Request('https://example.com', { method: 'POST', body: form })
    form.append('b', '2')
    expect(Array.from(await request.formData())).toEqual([['a', '1']])
  })

  it('cannot read a form with a React Native file reference in JavaScript', async () => {
    const form = new FormData()
    form.append('photo', { uri: 'file:///tmp/photo.jpg', name: 'photo.jpg' })
    expect(await rejectionOf(new Response(form).text())).toBeInstanceOf(TypeError)
  })
})

describe('FormData - parsing multipart', () => {
  function multipart(body: string, contentType = 'multipart/form-data; boundary=XYZ') {
    return new Response(body, { headers: { 'Content-Type': contentType } })
  }

  it('parses fields and files, unescaping quoted names', async () => {
    const form = await multipart(
      '--XYZ\r\nContent-Disposition: form-data; name="a%22b"\r\n\r\nvalue\r\n' +
      '--XYZ\r\nContent-Disposition: form-data; name="f"; filename="x.bin"\r\nContent-Type: application/octet-stream\r\n\r\n\u0001\u0002\r\n' +
      '--XYZ--\r\n',
    ).formData()
    expect(form.get('a"b')).toBe('value')
    const file = form.get('f')
    expect(file).toBeInstanceOf(File)
    if (!(file instanceof File)) return
    expect(file.name).toBe('x.bin')
    expect(file.type).toBe('application/octet-stream')
    expect(Array.from(await file.bytes())).toEqual([1, 2])
  })

  it('takes a quoted boundary', async () => {
    const form = await multipart('--XYZ\r\nContent-Disposition: form-data; name="a"\r\n\r\n1\r\n--XYZ--\r\n', 'multipart/form-data; boundary="XYZ"').formData()
    expect(form.get('a')).toBe('1')
  })

  it('parses an empty value', async () => {
    const form = await multipart('--XYZ\r\nContent-Disposition: form-data; name="a"\r\n\r\n\r\n--XYZ--\r\n').formData()
    expect(form.get('a')).toBe('')
  })

  const malformed: [string, string, string][] = [
    ['no boundary in the body', 'nothing here', 'multipart/form-data; boundary=XYZ'],
    ['no closing boundary', '--XYZ\r\nContent-Disposition: form-data; name="a"\r\n\r\n1\r\n', 'multipart/form-data; boundary=XYZ'],
    ['a part without headers', '--XYZ\r\nno header\r\n--XYZ--\r\n', 'multipart/form-data; boundary=XYZ'],
    ['a part without a field name', '--XYZ\r\nContent-Type: text/plain\r\n\r\n1\r\n--XYZ--\r\n', 'multipart/form-data; boundary=XYZ'],
    ['a Content-Type without a boundary', '--XYZ--\r\n', 'multipart/form-data'],
  ]
  for (const [name, body, contentType] of malformed) {
    it(`rejects ${name} with a TypeError`, async () => {
      expect(await rejectionOf(multipart(body, contentType).formData())).toBeInstanceOf(TypeError)
    })
  }
})

describe('FormData - sent with fetch', () => {
  // /echo returns the body native networking sent, with the Content-Type and boundary it chose.
  it('arrives as the same fields and file bytes', async () => {
    const form = new FormData()
    form.append('title', 'Hello')
    form.append('file', new File([new Uint8Array([0, 1, 2, 255])], 'data.bin', { type: 'application/octet-stream' }))
    const response = await fetch(`${BASE}/echo`, { method: 'POST', body: form })
    expect(response.headers.get('content-type')).toMatch(/^multipart\/form-data;/)
    const received = await response.formData()
    expect(received.get('title')).toBe('Hello')
    const file = received.get('file')
    expect(file).toBeInstanceOf(File)
    if (!(file instanceof File)) return
    expect(file.name).toBe('data.bin')
    expect(Array.from(await file.bytes())).toEqual([0, 1, 2, 255])
  })

  it('is sent from a Request too', async () => {
    const form = new FormData()
    form.append('a', '1')
    const response = await fetch(new Request(`${BASE}/echo`, { method: 'POST', body: form }))
    expect(Array.from(await response.formData())).toEqual([['a', '1']])
  })

  it('sends URLSearchParams as a urlencoded form', async () => {
    const params = new URLSearchParams()
    params.append('q', 'two words')
    const response = await fetch(`${BASE}/echo`, { method: 'POST', body: params })
    expect(response.headers.get('content-type')).toBe('application/x-www-form-urlencoded;charset=UTF-8')
    expect((await response.formData()).get('q')).toBe('two words')
  })
})

describe('FormData - sent with fetch, as the server receives it', () => {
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
