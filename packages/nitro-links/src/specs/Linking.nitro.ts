import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/Linking'

/** Opens URLs in other apps, such as the browser, and receives URLs that open this app. */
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

  /**
   * Sets the function that receives URLs that open this app, such as a tapped widget's URL or a
   * universal link. Passing a listener also delivers the URL that launched the app, if any.
   * Pass `undefined` to stop receiving them.
   */
  static setOnURL(onURL?: (url: string) => void): void
}
