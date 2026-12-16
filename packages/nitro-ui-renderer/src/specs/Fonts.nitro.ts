import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/Fonts'

/** Adds fonts that are not packaged in the app, such as fonts sent by the dev server. */
@Android({ language: 'kotlin', implementation: { className: 'HybridFonts' } })
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridFonts',
  },
})
export declare class Fonts extends HybridObject {
  /** Returns whether the app packages a font named {@linkcode name}. */
  static hasResource(name: string): boolean
  /**
   * Makes `Text` that uses the font {@linkcode name} show the system font until {@linkcode registerFont} adds it.
   */
  static expectFont(name: string): void
  /**
   * Makes a TrueType or OpenType font available to `Text` as {@linkcode name}.
   * @throws If {@linkcode data} is not a valid font file.
   */
  static registerFont(name: string, data: ArrayBuffer): void
}
