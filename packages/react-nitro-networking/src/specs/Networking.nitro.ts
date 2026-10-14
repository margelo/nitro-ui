import { iOS, type HybridObject } from 'nitro-modules'
import type { Response } from './Response.nitro'

export * from '#nitro/Networking'

/**
 * Provides native networking operations.
 * @see {@link Networking.fetch}
 */
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridNetworking',
  },
})
export declare class Networking extends HybridObject {
  static fetch(url: string): Promise<Response>
}
