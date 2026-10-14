import { iOS, type AnyJSON, type HybridObject } from 'nitro-modules'
import type { ResponseType } from '../ResponseType'

export * from '#nitro/Response'

@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridResponse',
  },
})
export declare class Response extends HybridObject {
  /** Response headers keyed by lowercase name; currently a record, not web Headers. */
  readonly headers: Record<string, string>
  /** HTTP status code, or 0 for a non-HTTP response. */
  readonly status: number
  /** Whether the HTTP status is in the 200–299 range. */
  readonly ok: boolean
  /** Empty because URLSession does not expose the HTTP reason phrase. */
  readonly statusText: string
  /** The final response URL. */
  readonly url: string
  /** Whether URLSession followed an HTTP redirect. */
  readonly redirected: boolean
  /** Native requests currently produce basic responses without browser CORS filtering. */
  readonly type: ResponseType
  /** Whether a body-consumption method has been called. */
  readonly bodyUsed: boolean

  arrayBuffer(): Promise<ArrayBuffer>
  /**
   * Reads the body as UTF-8 text like {@link text} and parses it as JSON.
   * Rejects with the JSON parse error if the body is not valid JSON.
   */
  json(): Promise<AnyJSON>
  text(): Promise<string>
}
