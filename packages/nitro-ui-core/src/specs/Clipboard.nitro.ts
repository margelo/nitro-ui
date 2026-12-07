import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/Clipboard'

/** Reads and writes text on the system clipboard. */
@Android({
  language: 'kotlin',
  implementation: { className: 'HybridClipboard' },
})
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridClipboard',
  },
})
export declare class Clipboard extends HybridObject {
  /**
   * Returns the text on the clipboard, or `undefined` when it holds no text.
   * iOS may ask the person to allow pasting first, and resolves with `undefined` if they don't.
   * Android shows a notice that the app read the clipboard, and returns `undefined` while the app is in the background.
   */
  static getString(): Promise<string | undefined>
  /**
   * Replaces the contents of the clipboard with text.
   * Resolves once the clipboard holds the text, and rejects if the system refuses it, such as text over about 1 MB on Android.
   */
  static setString(text: string): Promise<void>
  /**
   * Resolves with whether the clipboard holds text.
   * Unlike {@linkcode getString}, this doesn't ask the person for permission or show a notice.
   */
  static hasString(): Promise<boolean>
}
