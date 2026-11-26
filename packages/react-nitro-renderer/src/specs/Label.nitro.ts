import { Android, iOS } from 'nitro-core'
import type { View } from './View.nitro'

export * from '#nitro/Label'

/** System font weights accepted by {@linkcode Label.fontWeight}. */
export type FontWeight = 'regular' | 'medium' | 'semibold' | 'bold'
/** Line-limit truncation modes accepted by {@linkcode Label.ellipsizeMode}. */
export type EllipsizeMode = 'tail' | 'clip'

/** One contiguous range in the label's attributed text. */
export interface LabelSpan {
  text: string
  /** Optional foreground color in 0xRRGGBBAA format. */
  color?: number
  /** An absolute link destination. */
  href?: string
  underline?: boolean
}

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

  /** Enables native text selection and its system copy menu. Defaults to false. */
  selectable: boolean
  text?: string
  spans?: LabelSpan[]
  /** Overrides the system action for links in spans. Clear when the owner unmounts. */
  setOnLinkPress(handler: ((spanIndex: number) => void) | undefined): void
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
  /** Maximum number of lines. Zero allows unlimited lines. Defaults to zero. */
  numberOfLines: number
  /** Truncation at the line limit. Defaults to tail. */
  ellipsizeMode: EllipsizeMode
}
