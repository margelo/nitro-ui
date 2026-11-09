import type { View } from './View.nitro'

/**
 * Appearance-specific colors accepted by {@linkcode View.setBackgroundColor}.
 * @platform iOS
 */
export interface DynamicColor {
  /** The light appearance color as an unsigned 32-bit `0xRRGGBBAA` sRGB value. */
  light: number
  /** The dark appearance color as an unsigned 32-bit `0xRRGGBBAA` sRGB value. */
  dark: number
}

/** A fixed or appearance-specific background for {@linkcode View.setBackgroundColor}. */
export type BackgroundColor = number | DynamicColor
