import { mock } from 'bun:test'
import { resolve } from 'node:path'

const src = resolve(import.meta.dir, '../src')
const calls: any[] = []
;(globalThis as any).__nativeCalls = calls

const RequestMethod: Record<string | number, any> = {}
;['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'].forEach((name, index) => {
  RequestMethod[name] = index
  RequestMethod[index] = name
})

function fakeResponse(url: string, status: number, bytes: Uint8Array, headers: [string, string][]) {
  let offset = 0
  return {
    status, ok: status >= 200 && status < 300, statusText: '', url, redirected: false, type: 'basic', bodyUsed: false,
    headers: Object.fromEntries(headers),
    headerEntries: headers.map(([name, value]) => ({ name, value })),
    arrayBuffer: async () => bytes.slice().buffer,
    text: async () => new TextDecoder().decode(bytes),
    json: async () => JSON.parse(new TextDecoder().decode(bytes)),
    readBodyChunk: async () => {
      if (offset >= bytes.length) return undefined
      const chunk = bytes.slice(offset, offset + 4)
      offset += 4
      return chunk.buffer
    },
    cancelBody() {},
  }
}

const NativeNetworking = {
  fetch(url: string, options: any, _cancellation: any) {
    const body = options?.body
    const call = {
      url,
      method: RequestMethod[options?.method ?? 0],
      headers: options?.headers ?? {},
      data: typeof body === 'string' ? body : body instanceof ArrayBuffer ? new TextDecoder().decode(body) : null,
      form: options?.bodyFormData?.map((p: any) => ({ name: p.name, value: p.value, fileName: p.fileName, mimeType: p.mimeType, bytes: p.bytes ? new TextDecoder().decode(p.bytes) : undefined })),
    }
    calls.push(call)
    const status = url.endsWith('/204') ? 204 : 200
    const echo = new TextEncoder().encode(JSON.stringify(call))
    return Promise.resolve(fakeResponse(url, status, echo, [['content-type', 'application/json']]))
  },
}

mock.module(resolve(src, 'specs/Networking.nitro.ts'), () => ({ RequestMethod, Networking: NativeNetworking }))
mock.module(resolve(src, 'specs/FetchCancellation.nitro.ts'), () => ({
  FetchCancellation: class { cancelled = false; cancel() { this.cancelled = true } },
}))
mock.module(resolve(src, 'specs/Response.nitro.ts'), () => ({ Response: class {} }))
mock.module(resolve(src, 'specs/WebSocket.nitro.ts'), () => ({ WebSocket: class {} }))
