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
  /**
   * Makes a TrueType or OpenType font available to `Text` as {@linkcode name}.
   * @throws If {@linkcode data} is not a valid font file.
   */
  static registerFont(name: string, data: ArrayBuffer): void
}
