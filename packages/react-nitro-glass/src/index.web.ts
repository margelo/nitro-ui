export { LiquidGlassView, LiquidGlassContainerView, type LiquidGlassViewProps, type LiquidGlassContainerViewProps } from './web/glass'
export type { LiquidGlassEffect } from './specs/LiquidGlassEffect'
export type { LiquidGlassColorScheme } from './specs/LiquidGlassColorScheme'

/** Liquid Glass needs iOS 26; the web renders a blurred, translucent approximation instead. */
export const isLiquidGlassSupported = false
