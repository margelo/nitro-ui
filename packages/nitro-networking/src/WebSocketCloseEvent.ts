import type { WebSocket } from './specs/WebSocket.nitro'

/** Why a {@linkcode WebSocket} closed, like the DOM `CloseEvent`. */
export interface WebSocketCloseEvent {
  /**
   * The status code: the peer's code when it closed the connection, 1000 after a local
   * {@linkcode WebSocket.close}, and 1006 when the connection failed or dropped without a close frame.
   */
  code: number
  /** The reason the peer sent with its code, or an empty string. */
  reason: string
}
