import { WebHybridObject } from 'react-nitro-core/web'
import type { Configuration, MMKV as MMKVSpec } from './MMKV.nitro'

export type { Configuration }

type Value = string | number | boolean | ArrayBuffer
type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>

function memoryStorage(): Storage {
  const items = new Map<string, string>()
  return {
    get length() {
      return items.size
    },
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => { items.set(key, value) },
    removeItem: (key) => { items.delete(key) },
    key: (index) => [...items.keys()][index] ?? null,
  }
}

let shared: Storage | undefined
function storage(): Storage {
  if (shared !== undefined) return shared
  try {
    shared = window.localStorage
    const probe = '__react_nitro_mmkv_probe__'
    shared.setItem(probe, probe)
    shared.removeItem(probe)
  } catch {
    shared = memoryStorage()
  }
  return shared
}

function toBase64(buffer: ArrayBuffer): string {
  let binary = ''
  for (const byte of new Uint8Array(buffer)) binary += String.fromCharCode(byte)
  return btoa(binary)
}

function fromBase64(text: string): ArrayBuffer {
  const binary = atob(text)
  const bytes = new Uint8Array(binary.length)
  for (const [index, character] of Array.from(binary).entries()) bytes[index] = character.charCodeAt(0)
  return bytes.buffer
}

function encode(value: Value): string {
  if (typeof value === 'string') return `s${value}`
  if (typeof value === 'number') return `n${value}`
  if (typeof value === 'boolean') return value ? 'b1' : 'b0'
  return `a${toBase64(value)}`
}

function decode(raw: string): Value {
  const tag = raw[0]
  const body = raw.slice(1)
  if (tag === 'n') return Number(body)
  if (tag === 'b') return body === '1'
  if (tag === 'a') return fromBase64(body)
  return body
}

const caches = new Map<string, Map<string, string>>()

/** A synchronous key-value store persisted in `localStorage`, with the native MMKV API. */
export class MMKV extends WebHybridObject implements MMKVSpec {
  readonly id: string
  readonly #prefix: string
  readonly #cache: Map<string, string>

  constructor(configuration?: Configuration) {
    super()
    const id = configuration?.id ?? 'mmkv.default'
    if (id === '') throw new Error('An MMKV ID cannot be empty.')
    this.id = id
    this.#prefix = `${id}\\`
    const existing = caches.get(id)
    if (existing !== undefined) {
      this.#cache = existing
      return
    }
    const cache = new Map<string, string>()
    const store = storage()
    for (let index = 0; index < store.length; index++) {
      const key = store.key(index)
      if (key === null || key.startsWith(this.#prefix) === false) continue
      const value = store.getItem(key)
      if (value !== null) cache.set(key.slice(this.#prefix.length), value)
    }
    caches.set(id, cache)
    this.#cache = cache
  }

  get length(): number {
    return this.#cache.size
  }

  get byteSize(): number {
    let size = 0
    for (const [key, value] of this.#cache) size += (key.length + value.length) * 2
    return size
  }

  set(key: string, value: Value): void {
    if (key === '') throw new Error('An MMKV key cannot be empty.')
    const encoded = encode(value)
    storage().setItem(this.#prefix + key, encoded)
    this.#cache.set(key, encoded)
  }

  #read(key: string): Value | undefined {
    const raw = this.#cache.get(key)
    return raw === undefined ? undefined : decode(raw)
  }

  getString(key: string): string | undefined {
    const value = this.#read(key)
    if (value === undefined || typeof value === 'string') return value
    if (value instanceof ArrayBuffer) return new TextDecoder().decode(value)
    return String(value)
  }

  getNumber(key: string): number | undefined {
    const value = this.#read(key)
    if (value === undefined || typeof value === 'number') return value
    if (typeof value === 'boolean') return value ? 1 : 0
    if (typeof value === 'string') return Number(value)
    return new DataView(value).byteLength >= 8 ? new DataView(value).getFloat64(0, true) : 0
  }

  getBoolean(key: string): boolean | undefined {
    const value = this.#read(key)
    if (value === undefined || typeof value === 'boolean') return value
    if (typeof value === 'number') return value !== 0
    if (typeof value === 'string') return value.length > 0
    return value.byteLength > 0 && new Uint8Array(value)[0] !== 0
  }

  getBuffer(key: string): ArrayBuffer | undefined {
    const value = this.#read(key)
    if (value === undefined || value instanceof ArrayBuffer) return value
    return new TextEncoder().encode(String(value)).buffer
  }

  contains(key: string): boolean {
    return this.#cache.has(key)
  }

  remove(key: string): boolean {
    const present = this.#cache.delete(key)
    storage().removeItem(this.#prefix + key)
    return present
  }

  getAllKeys(): string[] {
    return [...this.#cache.keys()]
  }

  clearAll(): void {
    const store = storage()
    for (const key of this.#cache.keys()) store.removeItem(this.#prefix + key)
    this.#cache.clear()
  }

  trim(): void {}
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    const key = event.key
    if (key === null) {
      for (const cache of caches.values()) cache.clear()
      return
    }
    for (const [id, cache] of caches) {
      const prefix = `${id}\\`
      if (key.startsWith(prefix) === false) continue
      const name = key.slice(prefix.length)
      if (event.newValue === null) cache.delete(name)
      else cache.set(name, event.newValue)
    }
  })
}
