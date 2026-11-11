import { Android, iOS, type HybridObject } from 'nitro-core'
import type { Response } from './Response.nitro'

export * from '#nitro/Networking'

export interface RequestOptions {
  /** Additional request headers. A request with headers rejects cross-origin redirects. */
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
}
