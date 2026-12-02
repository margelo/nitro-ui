import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/LiquidGlass'

@iOS({ language: 'swift', implementation: { className: 'HybridLiquidGlass' } })
@Android({ language: 'kotlin', implementation: { className: 'HybridLiquidGlass' } })
export declare class LiquidGlass extends HybridObject {
  /** Whether the device renders the liquid glass material. */
  static readonly isSupported: boolean
}
