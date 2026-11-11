import { Android, iOS } from 'nitro-core'
import type { View } from './View.nitro'

export * from '#nitro/Label'

/** System font weights accepted by {@linkcode Label.fontWeight}. */
export type FontWeight = 'regular' | 'medium' | 'semibold' | 'bold'
/** Line-limit truncation modes accepted by {@linkcode Label.ellipsizeMode}. */
export type EllipsizeMode = 'tail' | 'clip'

@Android({
  language: 'kotlin',
  implementation: { className: 'HybridLabel' },
})
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridLabel',
  },
})
export declare class Label extends View {
  public constructor()

  text?: string
  /** Text color as 0xRRGGBBAA. Defaults to opaque black. */
  color: number
  /** Positive text size, in points on iOS and scaled pixels on Android. Defaults to 17. */
  fontSize: number
  /** System font weight. Non-regular weights require Android 9+. Defaults to regular. */
  fontWeight: FontWeight
  /**
   * Exact registered PostScript name on iOS; loads `assets/fonts/<name>.ttf` on Android.
   * The selected custom face determines its weight; fontWeight only affects system fonts.
   * An unknown face throws. Removing this property selects the system font.
   */
  fontFamily?: string
  /** Positive line spacing in the same units as fontSize. Undefined uses the font's metrics. */
  lineHeight?: number
  /** Maximum number of lines. Zero allows unlimited lines. Defaults to zero. */
  numberOfLines: number
  /** Truncation at the line limit. Defaults to tail. */
  ellipsizeMode: EllipsizeMode
}
