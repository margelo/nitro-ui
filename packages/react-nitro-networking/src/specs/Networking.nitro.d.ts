import type { HybridObject } from 'nitro-modules'
import type { Response } from './Response.nitro'
import type { WebSocket } from './WebSocket.nitro'

/**
 * Provides native networking operations.
 * @see {@link Networking.fetch}
 */
export declare class Networking extends HybridObject<{ ios: 'swift' }> {
  fetch(url: string): Promise<Response>

  /**
   * Creates a {@linkcode WebSocket} and starts connecting to an absolute `ws://` or `wss://` URL.
   * Throws for invalid URLs. Connection failures are delivered to the socket's error listeners.
   */
  createWebSocket(url: string): WebSocket
}
