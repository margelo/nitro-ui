import { LiquidGlass } from './specs/LiquidGlass.nitro'

/** Whether the device renders the liquid glass material: iOS 26 and later, unless the app opts out of the new design. */
export const isLiquidGlassSupported = LiquidGlass.isSupported
