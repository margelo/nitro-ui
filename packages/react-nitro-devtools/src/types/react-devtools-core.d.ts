// react-devtools-core ships without type declarations. These cover the backend calls the agent makes.
declare module 'react-devtools-core' {
  export interface BridgeMessage {
    event: string
    payload?: unknown
  }

  export interface CustomMessagingProtocol {
    onSubscribe(listener: (message: BridgeMessage) => void): void
    onUnsubscribe(listener: (message: BridgeMessage) => void): void
    onMessage(event: string, payload: unknown): void
    isReloadAndProfileSupported?: boolean
  }

  /** Installs the global hook. Call before React loads. */
  export function initialize(): void

  /** Starts a backend agent over a custom transport. Returns a function that detaches it from the hook. */
  export function connectWithCustomMessagingProtocol(protocol: CustomMessagingProtocol): (() => void) | undefined
}
