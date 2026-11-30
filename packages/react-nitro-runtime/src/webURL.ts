import { NativeURL, NativeURLSearchParams } from 'react-nitro-core/url'

function scalarString(value: unknown): string {
  const string = `${value}`
  return string.toWellFormed()
}

function parseURL(input: string | globalThis.URL, base?: string | globalThis.URL) {
  const url = scalarString(input)
  const baseURL = base === undefined ? undefined : scalarString(base)
  return NativeURL.parse(url, baseURL)
}

export class URL implements globalThis.URL {
  readonly #url: NativeURL
  #params?: URLSearchParams

  constructor(input: string | globalThis.URL | NativeURL, base?: string | globalThis.URL) {
    if (typeof input !== 'string' && input instanceof NativeURL) {
      this.#url = input
    } else {
      const url = parseURL(input, base)
      if (url === undefined) throw new TypeError('Invalid URL')
      this.#url = url
    }
  }

  static parse(input: string | globalThis.URL, base?: string | globalThis.URL): URL | null {
    if (arguments.length === 0) throw new TypeError('parse requires a URL')
    const url = parseURL(input, base)
    if (url === undefined) return null
    return new URL(url)
  }

  static canParse(input: string | globalThis.URL, base?: string | globalThis.URL): boolean {
    if (arguments.length === 0) throw new TypeError('canParse requires a URL')
    const url = scalarString(input)
    const baseURL = base === undefined ? undefined : scalarString(base)
    return NativeURL.canParse(url, baseURL)
  }

  get searchParams(): URLSearchParams {
    if (this.#params === undefined) {
      this.#params = new URLSearchParams(this.#url)
    }
    return this.#params
  }

  get [Symbol.toStringTag](): string { return 'URL' }
  get origin(): string { return this.#url.origin }
  get href(): string { return this.#url.href }
  set href(value: string) {
    const string = scalarString(value)
    if (!this.#url.setHref(string)) throw new TypeError('Invalid URL')
    this.#params?.[reset](this.#url.search)
  }

  get search(): string { return this.#url.search }
  set search(value: string) {
    this.#url.search = scalarString(value)
    this.#params?.[reset](this.#url.search)
  }

  get protocol(): string { return this.#url.protocol }
  set protocol(value: string) { this.#url.protocol = scalarString(value) }

  get username(): string { return this.#url.username }
  set username(value: string) { this.#url.username = scalarString(value) }

  get password(): string { return this.#url.password }
  set password(value: string) { this.#url.password = scalarString(value) }

  get host(): string { return this.#url.host }
  set host(value: string) { this.#url.host = scalarString(value) }

  get hostname(): string { return this.#url.hostname }
  set hostname(value: string) { this.#url.hostname = scalarString(value) }

  get port(): string { return this.#url.port }
  set port(value: string) { this.#url.port = scalarString(value) }

  get pathname(): string { return this.#url.pathname }
  set pathname(value: string) { this.#url.pathname = scalarString(value) }

  get hash(): string { return this.#url.hash }
  set hash(value: string) { this.#url.hash = scalarString(value) }

  toString(): string { return this.#url.href }
  toJSON(): string { return this.#url.href }
}

const reset = Symbol('reset')
type ParamsInit = string | Iterable<readonly [string, string]> | Record<string, string>

export class URLSearchParams implements globalThis.URLSearchParams {
  readonly #params: NativeURLSearchParams
  readonly #url?: NativeURL

  constructor(init: ParamsInit | NativeURL = '') {
    if (init instanceof NativeURL) {
      this.#url = init
      this.#params = new NativeURLSearchParams(init.search)
    } else if (init === null || typeof init !== 'object' && typeof init !== 'function') {
      const query = init === null ? '' : scalarString(init)
      this.#params = new NativeURLSearchParams(query)
    } else {
      this.#params = new NativeURLSearchParams('')
      if (Symbol.iterator in init && init[Symbol.iterator] != null) {
        for (const pair of init) {
          if (pair === null || typeof pair !== 'object' && typeof pair !== 'function' || typeof pair[Symbol.iterator] !== 'function') throw new TypeError('Expected a pair')
          const values = Array.from(pair, scalarString)
          const [name, value] = values
          if (values.length !== 2 || name === undefined || value === undefined) throw new TypeError('Expected a pair')
          this.#params.append(name, value)
        }
      } else {
        for (const key of Reflect.ownKeys(init)) {
          const descriptor = Object.getOwnPropertyDescriptor(init, key)
          if (descriptor?.enumerable !== true) continue
          const name = scalarString(key)
          const item: unknown = Reflect.get(init, key)
          const value = scalarString(item)
          this.#params.set(name, value)
        }
      }
    }
  }

  [reset](query: string): void { this.#params.reset(query) }

  #updateURL(): void {
    if (this.#url !== undefined) this.#url.search = this.#params.serialize()
  }

  get [Symbol.toStringTag](): string { return 'URLSearchParams' }
  get size(): number { return this.#params.size }

  append(name: string, value: string): void {
    if (arguments.length < 2) throw new TypeError('append requires a name and value')
    const key = scalarString(name)
    const item = scalarString(value)
    this.#params.append(key, item)
    this.#updateURL()
  }

  delete(name: string, value?: string): void {
    if (arguments.length === 0) throw new TypeError('delete requires a name')
    const key = scalarString(name)
    const item = value === undefined ? undefined : scalarString(value)
    this.#params.remove(key, item)
    this.#updateURL()
  }

  get(name: string): string | null {
    if (arguments.length === 0) throw new TypeError('get requires a name')
    const key = scalarString(name)
    return this.#params.get(key) ?? null
  }

  getAll(name: string): string[] {
    if (arguments.length === 0) throw new TypeError('getAll requires a name')
    const key = scalarString(name)
    return this.#params.getAll(key)
  }

  has(name: string, value?: string): boolean {
    if (arguments.length === 0) throw new TypeError('has requires a name')
    const key = scalarString(name)
    const item = value === undefined ? undefined : scalarString(value)
    return this.#params.has(key, item)
  }

  set(name: string, value: string): void {
    if (arguments.length < 2) throw new TypeError('set requires a name and value')
    const key = scalarString(name)
    const item = scalarString(value)
    this.#params.set(key, item)
    this.#updateURL()
  }

  sort(): void {
    this.#params.sort()
    this.#updateURL()
  }

  *entries(): IterableIterator<[string, string]> {
    for (let index = 0; index < this.size; index++) yield this.#params.entry(index)
  }

  *keys(): IterableIterator<string> {
    for (const [key] of this) yield key
  }

  *values(): IterableIterator<string> {
    for (const [, value] of this) yield value
  }

  [Symbol.iterator](): IterableIterator<[string, string]> { return this.entries() }

  forEach(callback: (value: string, key: string, params: globalThis.URLSearchParams) => void, thisArg?: unknown): void {
    if (typeof callback !== 'function') throw new TypeError('Expected a callback')
    for (const [key, value] of this) callback.call(thisArg, value, key, this)
  }

  toString(): string { return this.#params.serialize() }
}
