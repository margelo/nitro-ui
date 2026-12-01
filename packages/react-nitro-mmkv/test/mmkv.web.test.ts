import { GlobalRegistrator } from '@happy-dom/global-registrator'
import { beforeEach, describe, expect, test } from 'bun:test'

if (typeof document === 'undefined') GlobalRegistrator.register({ url: 'http://localhost/' })
const { MMKV } = await import('../src/MMKV.web')

beforeEach(() => {
  localStorage.clear()
})

describe('MMKV on the web', () => {
  test('stores typed values and reads them back with their types', () => {
    const storage = new MMKV({ id: `typed-${Math.random()}` })
    storage.set('string', 'value')
    storage.set('number', -42.5)
    storage.set('boolean', false)
    storage.set('bytes', new Uint8Array([1, 2, 255]).buffer)
    expect(storage.getString('string')).toBe('value')
    expect(storage.getNumber('number')).toBe(-42.5)
    expect(storage.getBoolean('boolean')).toBe(false)
    expect(Array.from(new Uint8Array(storage.getBuffer('bytes') ?? new ArrayBuffer(0)))).toEqual([1, 2, 255])
    expect(storage.length).toBe(4)
    expect(storage.byteSize).toBeGreaterThan(0)
  })

  test('persists across instances with the same ID and isolates different IDs', () => {
    const id = `shared-${Math.random()}`
    new MMKV({ id: id }).set('key', 'one')
    expect(new MMKV({ id: id }).getString('key')).toBe('one')
    expect(new MMKV({ id: `${id}-other` }).contains('key')).toBe(false)
  })

  test('removes keys and clears the store', () => {
    const storage = new MMKV({ id: `clear-${Math.random()}` })
    storage.set('a', 1)
    storage.set('b', 2)
    expect(storage.remove('a')).toBe(true)
    expect(storage.remove('a')).toBe(false)
    expect(storage.getAllKeys()).toEqual(['b'])
    storage.clearAll()
    expect(storage.getAllKeys()).toEqual([])
    expect(storage.getNumber('b')).toBeUndefined()
  })

  test('uses the default ID and rejects empty IDs and keys', () => {
    expect(new MMKV().id).toBe('mmkv.default')
    expect(() => new MMKV({ id: '' })).toThrow()
    expect(() => new MMKV().set('', 'x')).toThrow()
  })

  test('picks up writes from other tabs through storage events', () => {
    const id = `events-${Math.random()}`
    const storage = new MMKV({ id: id })
    window.dispatchEvent(new StorageEvent('storage', { key: `${id}\\remote`, newValue: 'sfrom another tab' }))
    expect(storage.getString('remote')).toBe('from another tab')
  })
})
