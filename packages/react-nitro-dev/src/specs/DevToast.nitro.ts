import type { HybridObject } from 'nitro-modules'

/** A small pill at the top of the screen for development status. */
export interface DevToast extends HybridObject<{ ios: 'swift' }> {
  /** Slides the pill in with an SF Symbol, replacing a visible one. */
  show(message: string, symbol: string, onPress?: () => void): void
  /** Slides the pill out. */
  hide(): void
}
