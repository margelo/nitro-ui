interface URL {
  href: string
  readonly origin: string
  protocol: string
  username: string
  password: string
  host: string
  hostname: string
  port: string
  pathname: string
  search: string
  readonly searchParams: URLSearchParams
  hash: string
  toString(): string
  toJSON(): string
}

declare var URL: {
  readonly prototype: URL
  new(input: string | URL, base?: string | URL): URL
  canParse(input: string | URL, base?: string | URL): boolean
  parse(input: string | URL, base?: string | URL): URL | null
}

interface URLSearchParams extends Iterable<[string, string]> {
  readonly size: number
  append(name: string, value: string): void
  delete(name: string, value?: string): void
  get(name: string): string | null
  getAll(name: string): string[]
  has(name: string, value?: string): boolean
  set(name: string, value: string): void
  sort(): void
  entries(): IterableIterator<[string, string]>
  keys(): IterableIterator<string>
  values(): IterableIterator<string>
  forEach(callback: (value: string, key: string, params: URLSearchParams) => void, thisArg?: unknown): void
  toString(): string
}

declare var URLSearchParams: {
  readonly prototype: URLSearchParams
  new(init?: string | Iterable<readonly [string, string]> | Record<string, string>): URLSearchParams
}

declare module 'core-js-pure/actual/url' {
  const URL: typeof globalThis.URL
  export default URL
}

declare module 'core-js-pure/actual/url-search-params' {
  const URLSearchParams: typeof globalThis.URLSearchParams
  export default URLSearchParams
}
