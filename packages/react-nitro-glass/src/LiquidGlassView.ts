import { processColor, registerView, viewPropsSetters, type ColorValue, type SharedViewProps } from 'react-nitro-renderer'
import type { LiquidGlassColorScheme } from './specs/LiquidGlassColorScheme'
import type { LiquidGlassEffect } from './specs/LiquidGlassEffect'
import { NativeLiquidGlassView } from './specs/NativeLiquidGlassView.nitro'

/** Props for a {@link LiquidGlassView}. */
export interface LiquidGlassViewProps extends SharedViewProps {
  /** Makes the glass respond to touches: it grows and shimmers. Defaults to `false`. */
  interactive?: boolean
  /** The variant of the glass material. Defaults to `'regular'`. */
  effect?: LiquidGlassEffect
  /** Animates changes to the glass. Defaults to `true`. */
  animated?: boolean
  /** The duration of glass animations in milliseconds. Defaults to UIKit's duration. */
  animationDuration?: number
  /** The tint of the glass. Defaults to no tint. */
  tintColor?: ColorValue
  /** The appearance of the glass. Defaults to `'system'`. */
  colorScheme?: LiquidGlassColorScheme
}

declare module 'react-nitro-renderer' {
  interface ViewDefinitionMap {
    LiquidGlassView: { view: NativeLiquidGlassView; props: LiquidGlassViewProps }
  }
}

/** A view with a liquid glass material on iOS 26 and later. Elsewhere it renders as a plain view. */
export const LiquidGlassView = registerView('LiquidGlassView', () => new NativeLiquidGlassView(), {
  ...viewPropsSetters,
  interactive: (view, interactive) => { view.interactive = interactive ?? false },
  effect: (view, effect) => { view.effect = effect ?? 'regular' },
  animated: (view, animated) => { view.animated = animated ?? true },
  animationDuration: (view, duration) => { view.animationDuration = duration === undefined ? undefined : duration / 1000 },
  tintColor: (view, tintColor) => { view.tintColor = tintColor === undefined ? undefined : processColor(tintColor) },
  colorScheme: (view, colorScheme) => { view.colorScheme = colorScheme ?? 'system' },
})
