import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/DevToast'

/** A small pill at the top of the screen for development status. */
@Android({ language: 'kotlin', implementation: { className: 'HybridDevToast' } })
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridDevToast',
  },
})
export declare class DevToast extends HybridObject {
  /** Slides the pill in with an SF Symbol, replacing a visible one. */
  static show(message: string, symbol: string, onPress?: () => void): void
  /** Slides the pill out. */
  static hide(): void
}
