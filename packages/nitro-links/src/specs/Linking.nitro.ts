import { Android, iOS, type HybridObject } from 'nitro-core'
import type { ListenerSubscription } from '../ListenerSubscription'

export * from '#nitro/Linking'

/** Opens URLs and observes links delivered to the app. */
@Android({
  language: 'kotlin',
  implementation: { className: 'HybridLinking' },
})
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridLinking',
  },
})
export declare class Linking extends HybridObject {
  public constructor()

  /** The URL used to launch the app, or undefined for a launch without a URL. */
  static getInitialURL(): Promise<string | undefined>

  /** Checks whether an installed app can handle a URL, subject to platform query restrictions. */
  static canOpenURL(url: string): Promise<boolean>

  /** Opens this app's page in the system settings. */
  static openSettings(): Promise<void>

  /** Observes URLs delivered while running. Links without a listener are not replayed. */
  addOnURLReceivedListener(listener: (url: string) => void): ListenerSubscription

  /**
   * Opens a URL in the app that handles it, such as the browser for `https` URLs.
   * Rejects when no app can open the URL.
   */
  static openURL(url: string): Promise<void>
}
