import type { ResponseHeader } from './index'

interface HeadersLike {
  get(name: string): string | null
  forEach(callback: (value: string, name: string) => void): void
}

export type HeadersInit = Record<string, string> | Iterable<readonly [string, string]> | HeadersLike

const fieldName = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/

function normalizeName(name: string): string {
  const value = String(name)
  if (!fieldName.test(value)) throw new TypeError('Invalid HTTP header name.')
  return value.toLowerCase()
}

function isHeaderWhitespace(code: number): boolean {
  return code === 32 || code === 9 || code === 13 || code === 10
}

function normalizeValue(value: string): string {
  const bytes = String(value)
  let normalized = bytes
  if (isHeaderWhitespace(bytes.charCodeAt(0)) || isHeaderWhitespace(bytes.charCodeAt(bytes.length - 1))) {
    // trim() also strips a few non-HTTP spaces. Keep them intact, and keep
    // characters outside the byte range visible to the validation below.
    if (/[\v\f\xA0\u0100-\uFFFF]/.test(bytes)) {
      let start = 0
      let end = bytes.length
      while (start < end && isHeaderWhitespace(bytes.charCodeAt(start))) start++
      while (end > start && isHeaderWhitespace(bytes.charCodeAt(end - 1))) end--
      normalized = bytes.slice(start, end)
    } else {
      normalized = bytes.trim()
    }
  }
  if (/[\x00\r\n\u0100-\u{10ffff}]/u.test(normalized)) throw new TypeError('Invalid HTTP header value.')
  return normalized
}

function combine(values: string[]): string {
  const first = values[0]
  return values.length === 1 && first !== undefined ? first : values.join(', ')
}

function isIterable(init: HeadersInit): init is Iterable<readonly [string, string]> {
  return Symbol.iterator in init
}

function isHeadersLike(init: Record<string, string> | HeadersLike): init is HeadersLike {
  return typeof init.get === 'function' && typeof init.forEach === 'function'
}

const toRequestFields = Symbol('toRequestFields')

export function requestHeaderFields(init: HeadersInit): Record<string, string> {
  const headers = init instanceof Headers ? init : new Headers(init)
  return headers[toRequestFields]()
}

export class Headers {
  private readonly fields = new Map<string, string[]>()
  private sortedEntries?: [string, string][]
  private immutable = false
  private containsResponseFields = false

  constructor(init?: HeadersInit) {
    if (init === undefined) return
    if (init instanceof Headers) {
      this.containsResponseFields = init.containsResponseFields
      for (const [name, values] of init.fields) {
        const copy = values.slice()
        this.fields.set(name, copy)
      }
    } else if (isIterable(init)) {
      for (const pair of init) {
        if (pair.length !== 2) throw new TypeError('Each header entry must contain a name and a value.')
        this.append(pair[0], pair[1])
      }
    } else if (isHeadersLike(init)) {
      init.forEach((value, name) => this.append(name, value))
    } else {
      const entries = Object.entries(init)
      for (const [name, value] of entries) this.append(name, value)
    }
  }

  static fromResponse(fields: readonly ResponseHeader[]): Headers {
    const headers = new Headers()
    for (const { name, value } of fields) {
      const key = name.toLowerCase()
      headers.appendValue(key, value)
    }
    headers.containsResponseFields = true
    headers.immutable = true
    return headers
  }

  append(name: string, value: string): void {
    this.ensureMutable()
    const key = normalizeName(name)
    const normalized = normalizeValue(value)
    this.appendValue(key, normalized)
  }

  set(name: string, value: string): void {
    this.ensureMutable()
    const key = normalizeName(name)
    const normalized = normalizeValue(value)
    this.fields.set(key, [normalized])
    this.sortedEntries = undefined
  }

  delete(name: string): void {
    this.ensureMutable()
    const key = normalizeName(name)
    this.fields.delete(key)
    this.sortedEntries = undefined
  }

  get(name: string): string | null {
    const key = normalizeName(name)
    const values = this.fields.get(key)
    if (values === undefined) return null
    return combine(values)
  }

  has(name: string): boolean {
    const key = normalizeName(name)
    return this.fields.has(key)
  }

  getSetCookie(): string[] {
    const values = this.fields.get('set-cookie')
    return values?.slice() ?? []
  }

  *entries(): IterableIterator<[string, string]> {
    for (let index = 0; ; index++) {
      const pairs = this.getSortedEntries()
      const pair = pairs[index]
      if (pair === undefined) return
      const [name, value] = pair
      yield [name, value]
    }
  }

  *keys(): IterableIterator<string> {
    for (const [key] of this) yield key
  }

  *values(): IterableIterator<string> {
    for (const [, value] of this) yield value
  }

  forEach(callback: (value: string, key: string, headers: Headers) => void, thisArg?: unknown): void {
    // Resolve each method once. Getters and prototype overrides are observable.
    const iterator = this[Symbol.iterator]
    const method = iterator === defaultIterator ? this.entries : iterator
    if (iterator !== defaultIterator || method !== defaultEntries) {
      const pairs = { [Symbol.iterator]: () => Reflect.apply(method, this, []) }
      for (const [key, value] of pairs) callback.call(thisArg, value, key, this)
      return
    }
    // A caller can mutate the headers in its callback. Recheck the sorted
    // entries on each step without yielding a new pair through a generator.
    for (let index = 0; ; index++) {
      const pair = this.getSortedEntries()[index]
      if (pair === undefined) return
      callback.call(thisArg, pair[1], pair[0], this)
    }
  }

  [Symbol.iterator](): IterableIterator<[string, string]> {
    return this.entries()
  }

  [toRequestFields](): Record<string, string> {
    const result: Record<string, string> = Object.create(null)
    for (const [name, values] of this.fields) {
      if (this.containsResponseFields) {
        const key = normalizeName(name)
        const normalized = values.map(normalizeValue)
        result[key] = normalized.join(', ')
      } else {
        result[name] = combine(values)
      }
    }
    return result
  }

  private appendValue(key: string, value: string): void {
    this.sortedEntries = undefined
    const values = this.fields.get(key)
    if (values) values.push(value)
    else this.fields.set(key, [value])
  }

  private getSortedEntries(): [string, string][] {
    if (this.sortedEntries) return this.sortedEntries
    const names = [...this.fields.keys()]
    names.sort()
    const pairs: [string, string][] = []
    for (const name of names) {
      const values = this.fields.get(name)
      if (!values) continue
      if (name === 'set-cookie') {
        for (const value of values) pairs.push([name, value])
      } else {
        const value = values.join(', ')
        pairs.push([name, value])
      }
    }
    this.sortedEntries = pairs
    return pairs
  }

  private ensureMutable(): void {
    if (this.immutable) throw new TypeError('Response headers are immutable.')
  }
}

const defaultIterator = Headers.prototype[Symbol.iterator]
const defaultEntries = Headers.prototype.entries
