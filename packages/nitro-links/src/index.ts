import { Linking as NativeLinking } from './specs/Linking.nitro'

const listeners = new Set<(url: string) => void>()
let lastURL: string | undefined

function deliver(url: string): void {
  lastURL = url
  for (const listener of listeners) listener(url)
}

/** Opens URLs in other apps, and receives the URLs that open this app. */
export const Linking = {
  /**
   * Opens a URL in the app that handles it, such as the browser for `https` URLs.
   * Rejects when no app can open the URL.
   */
  openURL(url: string): Promise<void> {
    return NativeLinking.openURL(url)
  },
  /** The most recent URL that opened this app, including the one that launched it. */
  get lastURL(): string | undefined {
    return lastURL
  },
  /**
   * Calls the listener for each URL that opens this app, such as a tapped widget's URL or a universal
   * link. The first listener also receives the URL that launched the app. Returns a function that
   * removes the listener.
   */
  addURLListener(listener: (url: string) => void): () => void {
    const wasEmpty = listeners.size === 0
    listeners.add(listener)
    if (wasEmpty) NativeLinking.setOnURL(deliver)
    return () => {
      listeners.delete(listener)
      if (listeners.size === 0) NativeLinking.setOnURL(undefined)
    }
  },
}
