import { Android, iOS, type HybridObject } from 'nitro-core'
import type { Response } from './Response.nitro'

export * from '#nitro/Networking'

export type RequestMethod = 'GET' | 'HEAD' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'OPTIONS'

export interface RequestOptions {
  /** HTTP method. Defaults to GET. */
  method?: RequestMethod
  /** UTF-8 text or raw bytes. GET and HEAD do not accept a body. */
  body?: string | ArrayBuffer
  /** Additional request headers. */
  headers?: Record<string, string>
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
  static fetch(url: string, options?: RequestOptions): Promise<Response>
  static readFormDataFile(uri: string): Promise<ArrayBuffer>
}
