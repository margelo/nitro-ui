import { Android, iOS } from 'nitro-core'
import type { View } from './View.nitro'

export * from '#nitro/Label'

/** System font weights accepted by {@linkcode Label.fontWeight}. */
export type FontWeight = 'regular' | 'medium' | 'semibold' | 'bold'
/** Line-limit truncation modes accepted by {@linkcode Label.ellipsizeMode}. */
export type EllipsizeMode = 'tail' | 'clip'
/** Horizontal alignment relative to the view's layout direction. */
export type TextAlignment = 'start' | 'center' | 'end' | 'justify'
/** OpenType features accepted by {@linkcode Label.fontVariant}. A font without a feature draws its default glyphs. */
export type FontVariant = 'small-caps' | 'oldstyle-nums' | 'lining-nums' | 'tabular-nums' | 'proportional-nums'
/**
 * iOS text renderers accepted by {@linkcode Label.iosRenderer}.
 * `label` supports every text property. `core-text` draws a single line and costs less to measure and draw.
 */
export type IOSTextRenderer = 'label' | 'core-text'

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
  /**
   * @param iosRenderer How iOS measures and draws the text. It is fixed for the label's lifetime.
   * Defaults to `label`.
   */
  public constructor(iosRenderer?: IOSTextRenderer)

  text?: string
  /** Text color as 0xRRGGBBAA. Defaults to opaque black. */
  color: number
  /** Positive text size, in points on iOS and scaled pixels on Android. Defaults to 17. */
  fontSize: number
  /** System font weight. Non-regular weights require Android 9+. Defaults to regular. */
  fontWeight: FontWeight
  /**
   * Resource identifier from an imported .ttf or .otf file.
   * The font file determines its weight. An unknown asset throws on update.
   * Removing this property selects the system font.
   */
  font?: string
  /** Positive line spacing in the same units as fontSize. Undefined uses the font's metrics. */
  lineHeight?: number
  /**
   * Space added after each character, in the same units as fontSize. Negative values tighten the text.
   * Zero turns off the font's kerning on iOS and changes nothing on Android. Undefined uses the font's spacing.
   */
  letterSpacing?: number
  /**
   * OpenType features of the font, such as `tabular-nums` for digits of equal width.
   * Undefined or empty uses the font's defaults.
   */
  fontVariant?: FontVariant[]
  /** Paragraph alignment inside the label. Undefined preserves native text alignment. */
  textAlign?: TextAlignment
  /** Maximum number of lines. Zero allows unlimited lines. Defaults to zero. */
  numberOfLines: number
  /** Truncation at the line limit. Defaults to tail. */
  ellipsizeMode: EllipsizeMode
  /**
   * How iOS measures and draws the text, as passed to the constructor. `core-text` supports every other
   * property on a single line, so it requires {@linkcode numberOfLines} to be 1. Android ignores it.
   * @throws On the next update if `core-text` is combined with another {@linkcode numberOfLines}.
   * @platform iOS
   */
  readonly iosRenderer: IOSTextRenderer
  /**
   * Number of lines the text took in its last layout, up to {@linkcode numberOfLines}. Zero for empty text.
   * Meant for development checks. On iOS only Debug builds have it, Release returns 0,
   * and the count ignores padding.
   */
  readonly lineCount: number
}
