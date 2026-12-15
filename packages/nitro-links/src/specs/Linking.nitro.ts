import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/Linking'

/** Opens URLs in other apps, such as the browser. */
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
  /**
   * Opens a URL in the app that handles it, such as the browser for `https` URLs.
   * Rejects when no app can open the URL.
   */
  static openURL(url: string): Promise<void>
}
