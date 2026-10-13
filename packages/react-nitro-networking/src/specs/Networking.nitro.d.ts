import { iOS, type HybridObject } from 'nitro-modules'
import type { Response } from './Response.nitro'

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
