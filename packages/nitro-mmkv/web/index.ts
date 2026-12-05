import { HybridObject, registerHybridClass } from 'nitro-ui-web'
import { z } from 'zod'
import type { Configuration, MMKV } from '../src/MMKV.nitro'

const storedValue = z.discriminatedUnion('type', [
  z.object({ type: z.literal('string'), value: z.string() }),
  z.object({ type: z.literal('number'), value: z.number() }),
  z.object({ type: z.literal('boolean'), value: z.boolean() }),
  z.object({ type: z.literal('buffer'), value: z.string() }),
])
type StoredValue = z.infer<typeof storedValue>

function encodeBase64(buffer: ArrayBuffer): string {
  let binary = ''
  for (const byte of new Uint8Array(buffer)) binary += String.fromCharCode(byte)
  return btoa(binary)
}

function decodeBase64(base64: string): ArrayBuffer {
  const binary = atob(base64)
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0))
  return bytes.buffer
}

/** An MMKV store kept in `localStorage`, under keys prefixed with the store ID. */
class WebMMKV extends HybridObject implements MMKV {
  readonly id: string
  readonly #prefix: string

  constructor(configuration?: Configuration) {
    super()
    const id = configuration?.id ?? 'mmkv.default'
    if (id === '') throw new Error('The MMKV ID must not be empty.')
    this.id = id
    this.#prefix = `mmkv:${id}:`
  }

  #keys(): string[] {
    const keys: string[] = []
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index)
      if (key !== null && key.startsWith(this.#prefix)) keys.push(key)
    }
    return keys
  }

  #read(key: string): StoredValue | undefined {
    const raw = localStorage.getItem(this.#prefix + key)
    if (raw === null) return undefined
    let json: unknown
    try {
      json = JSON.parse(raw)
    } catch {
      return undefined
    }
    const parsed = storedValue.safeParse(json)
    if (parsed.success === false) return undefined
    return parsed.data
  }

  get length() {
    return this.#keys().length
  }

  /** UTF-16 code units are two bytes each in `localStorage`. */
  get byteSize() {
    let size = 0
    for (const key of this.#keys()) size += (key.length + (localStorage.getItem(key)?.length ?? 0)) * 2
    return size
  }

  set(key: string, value: string | number | boolean | ArrayBuffer) {
    if (key === '') throw new Error('MMKV keys must not be empty.')
    let stored: StoredValue
    if (typeof value === 'string') {
      stored = { type: 'string', value: value }
    } else if (typeof value === 'number') {
      stored = { type: 'number', value: value }
    } else if (typeof value === 'boolean') {
      stored = { type: 'boolean', value: value }
    } else {
      stored = { type: 'buffer', value: encodeBase64(value) }
    }
    try {
      localStorage.setItem(this.#prefix + key, JSON.stringify(stored))
    } catch (error) {
      throw new Error(`Writing the MMKV key ${key} failed. The browser's storage may be full.`, { cause: error })
    }
  }

  getString(key: string) {
    const value = this.#read(key)
    return value?.type === 'string' ? value.value : undefined
  }

  getNumber(key: string) {
    const value = this.#read(key)
    return value?.type === 'number' ? value.value : undefined
  }

  getBoolean(key: string) {
    const value = this.#read(key)
    return value?.type === 'boolean' ? value.value : undefined
  }

  getBuffer(key: string) {
    const value = this.#read(key)
    return value?.type === 'buffer' ? decodeBase64(value.value) : undefined
  }

  contains(key: string) {
    return localStorage.getItem(this.#prefix + key) !== null
  }

  remove(key: string) {
    const present = this.contains(key)
    localStorage.removeItem(this.#prefix + key)
    return present
  }

  getAllKeys() {
    return this.#keys().map((key) => key.slice(this.#prefix.length))
  }

  clearAll() {
    for (const key of this.#keys()) localStorage.removeItem(key)
  }

  trim() {}
}

registerHybridClass('storage.MMKV', WebMMKV)
