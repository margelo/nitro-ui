// Stand-in for the Nitro native module surface that fetch.ts / Headers.ts import from './index'.
export enum RequestMethod { GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS }

export const PAYLOAD_BYTES = Number(process.env.PAYLOAD_BYTES ?? 65536)

export type ResponseHeader = { name: string; value: string }
export type RequestBody = unknown
export type RequestOptions = { method?: RequestMethod; headers?: Record<string, string>; body?: unknown; handleCookies?: boolean }

/** Mimics a native response that owns its body bytes. */
export class Response {
  readonly payload: ArrayBuffer
  private chunkRead = false
  status = 200
  ok = true
  statusText = 'OK'
  url = 'https://example.invalid/bytes'
  redirected = false
  type = 'basic'
  headerEntries: ResponseHeader[] = []
  constructor() {
    this.payload = new ArrayBuffer(PAYLOAD_BYTES)
    new Uint8Array(this.payload).fill(1)
  }
  arrayBuffer(): Promise<ArrayBuffer> { return Promise.resolve(this.payload) }
  text(): Promise<string> { return Promise.resolve('x') }
  json(): Promise<unknown> { return Promise.resolve({}) }
  readBodyChunk(): Promise<ArrayBuffer | undefined> {
    if (this.chunkRead) return Promise.resolve(undefined)
    this.chunkRead = true
    return Promise.resolve(this.payload)
  }
  cancelBody(): void {}
}

export class Networking {
  static fetch(_url: string, _options?: unknown, _cancellation?: unknown): Promise<Response> {
    return Promise.resolve(new Response())
  }
}
