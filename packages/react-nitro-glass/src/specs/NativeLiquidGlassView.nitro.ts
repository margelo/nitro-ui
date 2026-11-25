import { Android, iOS } from 'nitro-core'
import type { View } from 'react-nitro-renderer/hybrids'
import type { LiquidGlassColorScheme } from './LiquidGlassColorScheme'
import type { LiquidGlassEffect } from './LiquidGlassEffect'

export * from '#nitro/NativeLiquidGlassView'

/** A view backed by a liquid glass material on iOS 26 and later, and a plain view elsewhere. */
@iOS({ language: 'swift', implementation: { className: 'HybridNativeLiquidGlassView' } })
@Android({ language: 'kotlin', implementation: { className: 'HybridNativeLiquidGlassView' } })
export declare class NativeLiquidGlassView extends View {
  public constructor()
  effect: LiquidGlassEffect
  interactive: boolean
  tintColor: number | undefined
  colorScheme: LiquidGlassColorScheme
  animated: boolean
  /** In seconds. `undefined` uses UIKit's default duration. */
  animationDuration: number | undefined
}
