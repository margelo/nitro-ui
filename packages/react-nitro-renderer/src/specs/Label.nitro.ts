import { Android, iOS } from 'nitro-core'
import type { View } from './View.nitro'

export * from '#nitro/Label'

/** System font weights accepted by {@linkcode Label.fontWeight}. */
export type FontWeight = 'regular' | 'medium' | 'semibold' | 'bold'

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
}
