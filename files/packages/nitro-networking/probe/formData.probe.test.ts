import { describe, expect, it } from 'bun:test'
import { FormData } from '../src/FormData'
import { Blob, File } from '../src/Blob'
import { normalizeRequestBody } from '../src/RequestBody'

async function parts(form: FormData): Promise<any[]> {
  const result: any = await normalizeRequestBody(form as any)
  return result.bodyFormData.map((p: any) => ({ ...p, bytes: p.bytes ? new TextDecoder().decode(p.bytes) : undefined }))
}

describe('FormData entries (reported)', () => {
  it('append/get/getAll/set/delete order', () => {
    const f = new FormData()
    f.append('a', '1'); f.append('b', '2'); f.append('a', '3')
    expect(f.getAll('a')).toEqual(['1', '3'])
    f.set('a', 'new')
    expect(Array.from(f)).toEqual([['a', 'new'], ['b', '2']])
    f.delete('a')
    expect(Array.from(f.keys())).toEqual(['b'])
    // @ts-expect-error
    expect(() => f.append('x')).toThrow(TypeError)
    // @ts-expect-error
    f.append('u', undefined)
    expect(f.get('u')).toBe('undefined')
  })
  it('Blob becomes File named blob; filename renames; File kept', () => {
    const f = new FormData()
    f.append('b', new Blob(['data'], { type: 'text/plain' }))
    const v = f.get('b') as File
    expect(v).toBeInstanceOf(File)
    expect(v.name).toBe('blob')
    expect(v.type).toBe('text/plain')
    const file = new File(['x'], 'x.txt', { lastModified: 5 })
    f.append('f', file)
    expect(f.get('f')).toBe(file)
    f.set('f', file, 'y.txt')
    expect((f.get('f') as File).name).toBe('y.txt')
    expect((f.get('f') as File).lastModified).toBe(5)
  })
})

describe('FormData through normalizeRequestBody', () => {
  it('encodes strings, Blob, File and file reference in order', async () => {
    const f = new FormData()
    f.append('b', '2')
    f.append('blob', new Blob(['raw']))
    f.append('file', new File(['body'], 'n.txt', { type: 'text/plain' }))
    f.append('photo', { uri: 'file:///p.jpg', name: 'p.jpg', type: 'image/jpeg' })
    f.append('b', 'line1\nline2')
    const p = await parts(f)
    console.log('PARTS ' + JSON.stringify(p))
    expect(p).toEqual([
      { name: 'b', value: '2', bytes: undefined },
      { name: 'blob', fileName: 'blob', mimeType: 'application/octet-stream', bytes: 'raw' },
      { name: 'file', fileName: 'n.txt', mimeType: 'text/plain', bytes: 'body' },
      { name: 'photo', fileName: 'p.jpg', mimeType: 'image/jpeg', fileUri: 'file:///p.jpg', bytes: undefined },
      { name: 'b', value: 'line1\r\nline2', bytes: undefined },
    ])
  })
  it('renamed file reference sends the new filename', async () => {
    const f = new FormData()
    f.append('scan', { uri: 'file:///b.jpg', fileName: 'b.jpg', mimeType: 'image/png' }, 'scan.jpg')
    const p = await parts(f)
    expect(p[0]).toMatchObject({ fileName: 'scan.jpg', mimeType: 'image/png', fileUri: 'file:///b.jpg' })
  })
  it('non-string filename for a Blob is converted to a string', async () => {
    const f = new FormData()
    // @ts-expect-error JS callers
    f.append('x', new Blob(['1']), 123)
    const p = await parts(f)
    expect(p[0].fileName).toBe('123')
  })
  it('non-string filename for a file reference is converted to a string (edge)', async () => {
    const f = new FormData()
    // @ts-expect-error JS callers
    f.append('x', { uri: 'file:///a' }, 123)
    let error: unknown
    let p: any[] = []
    try { p = await parts(f) } catch (e) { error = e }
    console.log('REF_NONSTRING_FILENAME error=' + String(error) + ' stored=' + JSON.stringify(f.get('x')))
    expect(error).toBeUndefined()
    expect(p[0].fileName).toBe('123')
  })
  it('deleting during iteration matches browsers (skips next)', () => {
    const f = new FormData()
    f.append('a', '1'); f.append('b', '2'); f.append('c', '3')
    const seen: string[] = []
    for (const [n] of f) { seen.push(n); if (n === 'a') f.delete('a') }
    expect(seen).toEqual(['a', 'c'])
  })
})
