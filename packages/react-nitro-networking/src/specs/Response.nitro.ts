import { Android, iOS, type AnyJSON, type HybridObject } from 'nitro-core'
import type { ResponseType } from '../ResponseType'

export * from '#nitro/Response'

export interface ResponseHeader {
  name: string
  value: string
}

@Android({
  language: 'kotlin',
  implementation: { className: 'HybridResponse' },
})
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridResponse',
  },
})
export declare class Response extends HybridObject {
  /** Response headers keyed by lowercase name; currently a record, not web Headers. */
  readonly headers: Record<string, string>
  /** Response header entries, including individual Set-Cookie values. */
  readonly headerEntries: ResponseHeader[]
  /** HTTP status code, or 0 for a non-HTTP response. */
  readonly status: number
  /** Whether the HTTP status is in the 200–299 range. */
  readonly ok: boolean
  /** Currently empty on both platforms. */
  readonly statusText: string
  /** The final response URL. */
  readonly url: string
  /** Whether the native client followed an HTTP redirect. */
  readonly redirected: boolean
  /** Native requests currently produce basic responses without browser CORS filtering. */
  readonly type: ResponseType
  /** Whether a body-consumption method has been called. */
  readonly bodyUsed: boolean

  arrayBuffer(): Promise<ArrayBuffer>
  /**
   * Parses the body as UTF-8 JSON, skipping a leading UTF-8 BOM.
   * Rejects with the JSON parse error if the body is not valid JSON.
   */
  json(): Promise<AnyJSON>
  text(): Promise<string>
  /**
   * Resolves with the bytes received since the previous call, or `undefined` once the body ends.
   * Streamed bytes are not retained, so other body methods reject after the first call.
   */
  readBodyChunk(): Promise<ArrayBuffer | undefined>
  /** Stops receiving the body. Pending and later reads reject. */
  cancelBody(): void
}
