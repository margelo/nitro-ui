import { Linking as NativeLinking, type ListenerSubscription } from './specs/Linking.nitro'

export type { ListenerSubscription }
export interface URLEvent {
  url: string
}

let nativeLinking: NativeLinking | undefined

/** Opens URLs and receives custom scheme and universal/app links. */
export const Linking = {
  async openURL(url: string): Promise<void> {
    return NativeLinking.openURL(url)
  },

  async canOpenURL(url: string): Promise<boolean> {
    return NativeLinking.canOpenURL(url)
  },

  async openSettings(): Promise<void> {
    return NativeLinking.openSettings()
  },

  /** Returns the launch URL, or null when the app was opened without a link. */
  async getInitialURL(): Promise<string | null> {
    return await NativeLinking.getInitialURL() ?? null
  },

  /** Receives links opened while running. Call remove() when observation is no longer needed. */
  addEventListener(type: 'url', listener: (event: URLEvent) => void): ListenerSubscription {
    if (type !== 'url') throw new Error(`Unknown Linking event: ${type}`)
    if (nativeLinking === undefined) nativeLinking = new NativeLinking()
    return nativeLinking.addOnURLReceivedListener((url) => listener({ url: url }))
  },
}
