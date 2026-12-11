import type { ListenerSubscription } from './ListenerSubscription'
import { Linking as NativeLinking } from './specs/Linking.nitro'

const nativeLinking = new NativeLinking()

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
  addOnURLReceivedListener(listener: (url: string) => void): ListenerSubscription {
    return nativeLinking.addOnURLReceivedListener(listener)
  },
}
