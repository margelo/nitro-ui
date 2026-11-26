import { Android, iOS } from 'nitro-core'
import type { View } from './View.nitro'

export * from '#nitro/ActivityIndicator'

export type ActivityIndicatorSize = 'small' | 'large'

/** A platform indeterminate progress indicator. */
@Android({ language: 'kotlin', implementation: { className: 'HybridActivityIndicator' } })
@iOS({ language: 'swift', implementation: { className: 'HybridActivityIndicator' } })
export declare class ActivityIndicator extends View {
  public constructor()
  /** Defaults to small. */
  indicatorSize: ActivityIndicatorSize
  /** Start or stop the native animation. Defaults to true. */
  animating: boolean
  /** Indicator tint as 0xRRGGBBAA. Omit to restore the native tint. */
  setIndicatorColor(color?: number): void
}
