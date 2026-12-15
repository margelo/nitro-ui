import { Android, iOS, type HybridObject } from 'nitro-core'
import type { FetchCancellation } from './FetchCancellation.nitro'
import type { Response } from './Response.nitro'

export * from '#nitro/Networking'

export enum RequestMethod {
  GET,
  HEAD,
  POST,
  PUT,
  PATCH,
  DELETE,
  OPTIONS,
}

/** Multipart field names and filenames are escaped for Content-Disposition before crossing the bridge. */
export interface FormDataPart {
  name: string
  value?: string
  fileUri?: string
  bytes?: ArrayBuffer
  fileName?: string
  mimeType?: string
}

export interface RequestOptions {
  /** HTTP method. Defaults to GET. */
  method?: RequestMethod
  /** UTF-8 text or raw bytes. GET and HEAD do not accept a body. */
  body?: string | ArrayBuffer
  bodyFormData?: FormDataPart[]
  /** Additional request headers. */
  headers?: Record<string, string>
  /** Used to explicitly set httpShouldSetCookies to false */
  handleCookies?: boolean
}

/**
 * Provides native networking operations.
 * @see {@link Networking.fetch}
 */
@Android({
  language: 'kotlin',
  implementation: { className: 'HybridNetworking' },
})
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridNetworking',
  },
})
export declare class Networking extends HybridObject {
  static fetch(url: string, options?: RequestOptions, cancellation?: FetchCancellation): Promise<Response>
}
